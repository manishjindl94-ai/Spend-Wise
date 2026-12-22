import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clock3, Pencil, PiggyBank, Plus, Target, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card, { CardHeader } from '../components/ui/Card.jsx'
import AmountInput from '../components/ui/AmountInput.jsx'
import ProgressBar from '../components/ui/ProgressBar.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../lib/api.js'
import { money, moneyCompact, percent, shortDate, signedMoney } from '../lib/format.js'
import { useDialogFocusTrap } from '../lib/useDialogFocusTrap.js'

function SavingsTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload
  if (!point) return null
  return (
    <div className="rounded-lg border border-line bg-surface px-3.5 py-3 text-[13px] shadow-[var(--shadow)]">
      <p className="mb-1.5 font-semibold text-ink">{point.fullDate}</p>
      <p className="flex items-center justify-between gap-4 text-muted">
        <span>Accumulated savings</span>
        <b className="tabular-nums text-ink">{money(point.total)}</b>
      </p>
      {point.opening > 0 && (
        <p className="flex items-center justify-between gap-4 text-muted">
          <span>Opening balance</span>
          <b className="tabular-nums text-ink">{money(point.opening)}</b>
        </p>
      )}
      {point.contributed > 0 && (
        <p className="flex items-center justify-between gap-4 text-muted">
          <span>Contributed</span>
          <b className="tabular-nums text-income">+{money(point.contributed)}</b>
        </p>
      )}
      {point.withdrawn > 0 && (
        <p className="flex items-center justify-between gap-4 text-muted">
          <span>Withdrawn</span>
          <b className="tabular-nums text-expense">−{money(point.withdrawn)}</b>
        </p>
      )}
      {point.hasBreakdown && (
        <p className="mt-1 flex items-center justify-between gap-4 border-t border-line pt-1 text-muted">
          <span>Day net change</span>
          <b className={`tabular-nums ${point.net_change >= 0 ? 'text-income' : 'text-expense'}`}>{signedMoney(point.net_change)}</b>
        </p>
      )}
    </div>
  )
}

const INPUT='field-control mt-1.5'
const todayString=()=>{const date=new Date();return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
const blankGoal=()=>({title:'',target_amount:'',deadline:'',description:''})
const blankEntry=()=>({type:'contribution',amount:'',date:todayString(),description:''})
function statusFor(goal){
  if(goal.saved_amount>=goal.target_amount)return {label:'Completed',tone:'text-income bg-income/12',progress:'done',icon:CircleCheck}
  if(goal.deadline&&goal.deadline<todayString())return {label:'Overdue',tone:'text-expense bg-expense/12',progress:'over',icon:CircleAlert}
  return {label:'In progress',tone:'text-brand bg-brand/12',progress:'ok',icon:Target}
}
function daysUntil(deadline){if(!deadline)return null;return Math.ceil((new Date(`${deadline}T00:00:00Z`)-new Date(`${todayString()}T00:00:00Z`))/86400000)}
function requiredMonthly(goal,remaining){if(!goal.deadline||remaining<=0)return null;const days=Math.max(1,daysUntil(goal.deadline));return remaining/(days/30.4375)}
function validDate(value){const date=new Date(`${value}T00:00:00Z`);return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value}

export default function SavingsGoals(){
  const {refreshUser}=useAuth()
  const [goals,setGoals]=useState([]),[summary,setSummary]=useState(null),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[attempt,setAttempt]=useState(0)
  const [editingGoal,setEditingGoal]=useState(null),[goalForm,setGoalForm]=useState(blankGoal),[goalError,setGoalError]=useState(''),[savingGoal,setSavingGoal]=useState(false)
  const [historyGoal,setHistoryGoal]=useState(null),[history,setHistory]=useState(null),[historyPage,setHistoryPage]=useState(1),[historyLoading,setHistoryLoading]=useState(false),[historyError,setHistoryError]=useState(''),[notice,setNotice]=useState('')
  const [entry,setEntry]=useState(null),[entryForm,setEntryForm]=useState(blankEntry),[entryError,setEntryError]=useState(''),[savingEntry,setSavingEntry]=useState(false),[busyId,setBusyId]=useState(null)
  const goalDialogRef=useDialogFocusTrap(Boolean(editingGoal),()=>{if(!savingGoal)setEditingGoal(null)})
  const historyDialogRef=useDialogFocusTrap(Boolean(historyGoal),()=>{if(!entry&&!editingGoal){setHistoryGoal(null);setHistory(null)}},!entry&&!editingGoal)
  const entryDialogRef=useDialogFocusTrap(Boolean(entry),()=>{if(!savingEntry)setEntry(null)})

  const load=useCallback(async()=>{setLoading(true);try{const [goalResult,summaryResult]=await Promise.all([apiGet('/api/goals'),apiGet('/api/goals/summary')]);setGoals(goalResult.goals);setSummary(summaryResult);setLoadError('')}catch(err){if(err.status===401)await refreshUser();setLoadError(err.message)}finally{setLoading(false)}},[refreshUser])
  useEffect(()=>{const timer=window.setTimeout(load,0);return()=>window.clearTimeout(timer)},[load,attempt])

  function openNew(){setGoalForm(blankGoal());setGoalError('');setEditingGoal({mode:'new'})}
  function openEdit(goal){setGoalForm({title:goal.title,target_amount:String(goal.target_amount),deadline:goal.deadline||'',description:goal.description||''});setGoalError('');setEditingGoal(goal)}
  function changeGoal(event){const{name,value}=event.target;setGoalForm((old)=>({...old,[name]:value}))}
  async function saveGoal(event){event.preventDefault();setGoalError('');const title=goalForm.title.trim(),target=Number(goalForm.target_amount),description=goalForm.description.trim();if(!title||title.length>100)return setGoalError('Enter a title of up to 100 characters.');if(!Number.isFinite(target)||target<=0||target>1e9)return setGoalError('Enter a target greater than 0 and no more than 1,000,000,000.');if(goalForm.deadline&&!validDate(goalForm.deadline))return setGoalError('Choose a valid deadline.');if(description.length>500)return setGoalError('Description must be 500 characters or fewer.');const isNew=editingGoal.mode==='new';setSavingGoal(true);try{await apiRequest(isNew?'/api/goals':`/api/goals/${editingGoal.id}`,{method:isNew?'POST':'PUT',body:{title,target_amount:target,deadline:goalForm.deadline||null,description:description||null,...(isNew?{saved_amount:0}:{})}});setEditingGoal(null);setNotice(isNew?'Savings goal created.':'Savings goal updated.');await load()}catch(err){if(err.status===401)await refreshUser();else setGoalError(err.message)}finally{setSavingGoal(false)}}
  async function deleteGoal(goal){if(!window.confirm(`Delete “${goal.title}” and its contribution history? This cannot be undone.`))return;setBusyId(goal.id);try{await apiRequest(`/api/goals/${goal.id}`,{method:'DELETE'});setNotice('Savings goal deleted.');await load()}catch(err){if(err.status===401)await refreshUser();else setLoadError(err.message)}finally{setBusyId(null)}}

  async function openHistory(goal,page=1){setHistoryGoal(goal);setHistoryPage(page);setHistory(null);setHistoryError('');setHistoryLoading(true);try{const result=await apiGet(`/api/goals/${goal.id}/contributions?page=${page}&pageSize=25`);setHistory(result)}catch(err){if(err.status===401)await refreshUser();setHistoryError(err.message)}finally{setHistoryLoading(false)}}
  function openNewEntry(type='contribution'){setEntryForm({...blankEntry(),type});setEntryError('');setEntry({mode:'new'})}
  function openEditEntry(item){setEntryForm({type:item.type,amount:String(item.amount),date:item.date,description:item.description||''});setEntryError('');setEntry(item)}
  function changeEntry(event){const{name,value}=event.target;setEntryForm((old)=>({...old,[name]:value}))}
  async function saveEntry(event){event.preventDefault();setEntryError('');const amount=Number(entryForm.amount),description=entryForm.description.trim();if(!Number.isFinite(amount)||amount<=0||amount>1e9)return setEntryError('Enter an amount greater than 0.');if(!['contribution','withdrawal'].includes(entryForm.type))return setEntryError('Choose a valid record type.');if(!validDate(entryForm.date))return setEntryError('Choose a valid date.');if(description.length>500)return setEntryError('Description must be 500 characters or fewer.');setSavingEntry(true);try{const isNew=entry.mode==='new';await apiRequest(isNew?`/api/goals/${historyGoal.id}/contributions`:`/api/goals/${historyGoal.id}/contributions/${entry.id}`,{method:isNew?'POST':'PUT',body:{type:entryForm.type,amount,date:entryForm.date,description:description||null}});setEntry(null);setNotice(isNew?'Goal balance updated.':'Savings record updated.');await Promise.all([load(),openHistory(historyGoal,historyPage)])}catch(err){if(err.status===401)await refreshUser();else setEntryError(err.message)}finally{setSavingEntry(false)}}
  async function deleteEntry(item){if(!window.confirm(`Delete this ${item.type} record? The goal balance will be recalculated.`))return;setBusyId(item.id);try{await apiRequest(`/api/goals/${historyGoal.id}/contributions/${item.id}`,{method:'DELETE'});setNotice('Savings record deleted.');const nextPage=history.contributions.length===1&&historyPage>1?historyPage-1:historyPage;await Promise.all([load(),openHistory(historyGoal,nextPage)])}catch(err){if(err.status===401)await refreshUser();else setHistoryError(err.message)}finally{setBusyId(null)}}
  function retry(){setLoadError('');setAttempt((value)=>value+1)}

  const stats=summary?[['Saved across goals',money(summary.total_savings),PiggyBank,'text-income'],['Contributions',money(summary.total_contributed),TrendingUp,'text-income'],['Withdrawals',money(summary.total_withdrawn),TrendingDown,'text-warn'],['Completed goals',`${summary.completed_goals} / ${goals.length}`,CircleCheck,'text-brand']]:[]
  const rawTimeline = Array.isArray(summary?.progress_timeline) && summary.progress_timeline.length
    ? summary.progress_timeline
    : (summary?.progress_over_time || []).map((item) => ({ date: `${item.month}-01`, total: item.total, contributed: 0, withdrawn: 0, opening: 0, net_change: 0, fallbackMonthly: true }))
  const progressPoints = rawTimeline.map((item) => {
    const parsed = new Date(`${item.date}T00:00:00`)
    const valid = !Number.isNaN(parsed.getTime())
    return {
      ...item,
      total: Number.isFinite(Number(item.total)) ? Number(item.total) : 0,
      contributed: Number.isFinite(Number(item.contributed)) ? Number(item.contributed) : 0,
      withdrawn: Number.isFinite(Number(item.withdrawn)) ? Number(item.withdrawn) : 0,
      opening: Number.isFinite(Number(item.opening)) ? Number(item.opening) : 0,
      net_change: Number.isFinite(Number(item.net_change)) ? Number(item.net_change) : 0,
      hasBreakdown: !item.fallbackMonthly,
      label: valid
        ? parsed.toLocaleDateString('en-US', item.fallbackMonthly ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' })
        : item.date,
      fullDate: valid
        ? parsed.toLocaleDateString('en-US', item.fallbackMonthly ? { month: 'long', year: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' })
        : item.date,
    }
  })
  return <>
    <PageHeader title="Savings goals" subtitle="Track progress and keep a complete record of every change" action={<button onClick={openNew} className="btn-primary"><Plus size={17}/> Add goal</button>}/>
    {loadError&&<div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense"><span>{loadError}</span><button onClick={retry} className="font-semibold underline">Retry</button></div>}
    {notice&&<p role="status" className="mb-4 rounded-xl border border-income/25 bg-income/10 px-4 py-3 text-sm text-income">{notice}</p>}
    {loading?<p className="grid min-h-48 place-items-center text-sm text-muted">Loading your savings goals…</p>:summary&&<>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([label,value,Icon,tone])=><Card key={label} variant="pink" className="p-5"><div className="flex items-center justify-between"><p className="text-sm text-muted">{label}</p><Icon size={18} className={tone}/></div><p className={`mt-3 font-display text-2xl font-semibold ${tone}`}>{value}</p></Card>)}</div>
      {goals.length?<div className="grid gap-4 sm:grid-cols-2">{goals.map((goal)=>{
        const progress=goal.target_amount>0?Math.min(100,Math.max(0,goal.saved_amount/goal.target_amount*100)):0
        const remaining=Math.max(0,goal.target_amount-goal.saved_amount),status=statusFor(goal),StatusIcon=status.icon,days=daysUntil(goal.deadline),monthly=requiredMonthly(goal,remaining)
        return <Card key={goal.id} variant="pink" className="p-5">
          <div className="flex items-start gap-3"><span className={`grid size-11 shrink-0 place-items-center rounded-xl ${status.progress==='done'?'bg-income/12 text-income':'bg-brand/12 text-brand'}`}><PiggyBank size={20}/></span><div className="min-w-0 flex-1"><h2 className="truncate font-display text-[15px] font-semibold">{goal.title}</h2><p className="mt-0.5 text-xs text-muted">{goal.deadline?`Due ${shortDate(goal.deadline)}`:'No deadline'}</p></div><button onClick={()=>openEdit(goal)} disabled={busyId===goal.id} aria-label={`Edit ${goal.title}`} className="action-icon-button"><Pencil size={15}/></button><button onClick={()=>deleteGoal(goal)} disabled={busyId===goal.id} aria-label={`Delete ${goal.title}`} className="action-icon-button action-icon-button--danger"><Trash2 size={15}/></button></div>
          <div className="mt-5 flex items-center justify-between gap-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${status.tone}`}><StatusIcon size={13}/>{status.label}</span><span className="font-display text-lg font-semibold">{percent(progress)}</span></div>
          <div className="my-3"><ProgressBar value={progress} tone={status.progress} label={`${goal.title} progress`}/></div>
          <div className="flex flex-wrap justify-between gap-2 text-sm"><p className="text-muted"><b className="text-ink">{money(goal.saved_amount)}</b> saved of {money(goal.target_amount)}</p><p className="text-muted">{remaining>0?`${money(remaining)} to go`:'Target reached'}</p></div>
          <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Goal milestones">{[25,50,75,100].map((milestone)=><span key={milestone} className={`rounded-full px-2 py-1 text-[11px] font-semibold ${progress>=milestone?'bg-income/12 text-income':'bg-surface2 text-muted'}`}>{progress>=milestone?'✓ ':''}{milestone}%</span>)}</div>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs text-muted">{goal.deadline&&<span className="flex items-center gap-1"><CalendarClock size={14}/>{days<0?`${Math.abs(days)} days overdue`:days===0?'Due today':`${days} days remaining`}</span>}{monthly!==null&&<span className="flex items-center gap-1"><Clock3 size={14}/>{money(monthly)}/month to reach target</span>}</div>
          {goal.description&&<p className="mt-3 line-clamp-2 text-sm text-muted">{goal.description}</p>}
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3"><p className="text-xs text-muted">{money(goal.total_contributed)} contributed · {money(goal.total_withdrawn)} withdrawn</p><button onClick={()=>openHistory(goal)} className="btn-quiet text-brand">History</button></div>
        </Card>
      })}</div>:<Card className="py-14 text-center"><div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand/12 text-brand"><PiggyBank size={23}/></div><h2 className="mt-4 font-display text-lg font-semibold">No savings goals yet</h2><p className="mx-auto mt-1 max-w-sm text-sm text-muted">Create a goal and track every contribution and withdrawal.</p><button onClick={openNew} className="btn-primary mt-5"><Plus size={16}/>Create your first goal</button></Card>}
      <Card variant="pink" className="mt-6 p-5"><CardHeader title="Savings progress over time" subtitle="Cumulative savings balance across recorded opening balances, contributions, and withdrawals"/>{progressPoints.length===1?<div className="rounded-xl bg-surface2 p-5"><p className="text-sm text-muted">{progressPoints[0].fullDate}</p><p className="mt-1 font-display text-2xl font-semibold text-brand">{money(progressPoints[0].total)}</p><p className="mt-1 text-xs text-muted">One recorded balance</p></div>:progressPoints.length>1?<div className="chart-frame h-[290px]"><ResponsiveContainer width="100%" height={290} minWidth={0}><AreaChart data={progressPoints} margin={{top:14,right:14,left:4,bottom:18}}><defs><linearGradient id="fill-savings-progress" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-pink)" stopOpacity={0.32}/><stop offset="100%" stopColor="var(--chart-pink)" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fill:'var(--muted)',fontSize:12}} dy={8} label={{value:'Date',position:'insideBottom',offset:-8,fill:'var(--muted)',fontSize:11}}/><YAxis axisLine={false} tickLine={false} width={64} tick={{fill:'var(--muted)',fontSize:12}} tickFormatter={moneyCompact} domain={[0,(max)=>max>0?max*1.15:1]} label={{value:'Balance',angle:-90,position:'insideLeft',fill:'var(--muted)',fontSize:11}}/><Tooltip content={<SavingsTooltip/>}/><Legend verticalAlign="top" align="right" height={28} wrapperStyle={{fontSize:12,color:'var(--muted)'}}/><Area type="monotone" dataKey="total" name="Accumulated savings" stroke="var(--chart-pink)" strokeWidth={3} fill="url(#fill-savings-progress)" dot={{r:4,fill:'var(--chart-pink)',stroke:'var(--surface)',strokeWidth:2}} activeDot={{r:6}}/></AreaChart></ResponsiveContainer></div>:<div className="chart-empty-state h-[250px]"><div><p className="font-medium text-ink">No contribution history yet</p><p className="mt-1 text-xs text-muted">Record a contribution or opening balance on a savings goal to track progress over time.</p></div></div>}</Card>
    </>}

    {editingGoal&&<div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]"><section ref={goalDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="goal-dialog-title" className="rise my-auto w-full max-w-xl rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7"><div className="mb-5 flex items-start justify-between"><div><h2 id="goal-dialog-title" className="font-display text-xl font-semibold">{editingGoal.mode==='new'?'Create savings goal':'Edit savings goal'}</h2><p className="mt-1 text-sm text-muted">Balance changes are recorded in goal history.</p></div><button onClick={()=>setEditingGoal(null)} aria-label="Close dialog" className="btn-quiet"><X size={18}/></button></div>
      <form onSubmit={saveGoal} className="space-y-4">{goalError&&<p role="alert" className="feedback-error">{goalError}</p>}<label className="block text-sm font-medium">Goal title<input name="title" value={goalForm.title} onChange={changeGoal} maxLength={100} required className={INPUT}/></label><label className="block text-sm font-medium">Target amount<AmountInput name="target_amount" min="0.01" max="1000000000" step="0.01" value={goalForm.target_amount} onChange={changeGoal} required className={INPUT} placeholder="0.00"/></label><label className="block text-sm font-medium">Deadline <span className="text-muted">(optional)</span><input name="deadline" type="date" value={goalForm.deadline} onChange={changeGoal} className={INPUT}/></label><label className="block text-sm font-medium">Description <span className="text-muted">(optional)</span><textarea name="description" rows={3} maxLength={500} value={goalForm.description} onChange={changeGoal} className={`${INPUT} resize-y`}/></label><div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={()=>setEditingGoal(null)} className="btn-secondary">Cancel</button><button type="submit" disabled={savingGoal} className="btn-primary">{savingGoal?'Saving…':'Save goal'}</button></div></form>
    </section></div>}

    {historyGoal&&<div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]"><section ref={historyDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="history-title" className="rise my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7"><div className="mb-5 flex items-start justify-between"><div><h2 id="history-title" className="font-display text-xl font-semibold">{historyGoal.title} history</h2><p className="mt-1 text-sm text-muted">Balance changes and opening balance</p></div><button onClick={()=>{setHistoryGoal(null);setHistory(null)}} aria-label="Close history" className="btn-quiet"><X size={18}/></button></div>
      {historyError&&<div role="alert" className="feedback-error">{historyError}<button onClick={()=>openHistory(historyGoal)} className="ml-2 font-semibold underline">Retry</button></div>}
      {historyLoading?<p className="py-10 text-center text-sm text-muted">Loading contribution history…</p>:history&&<>
        <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="rounded-lg bg-surface2 p-3"><p className="text-xs text-muted">Opening balance</p><b>{money(history.opening_balance)}</b></div><div className="rounded-lg bg-income/10 p-3"><p className="text-xs text-muted">Contributed</p><b className="text-income">{money(history.total_contributed)}</b></div><div className="rounded-lg bg-warn/10 p-3"><p className="text-xs text-muted">Withdrawn</p><b className="text-warn">{money(history.total_withdrawn)}</b></div></div>
        <div className="mb-4 flex flex-wrap gap-2"><button onClick={()=>openNewEntry('contribution')} className="btn-primary"><Plus size={15}/>Add money</button><button onClick={()=>openNewEntry('withdrawal')} className="btn-secondary">Record withdrawal</button></div>
        {history.contributions.length?<ul className="divide-y divide-line">{history.contributions.map((item)=><li key={item.id} className="flex flex-wrap items-center gap-3 py-3"><span className={`grid size-9 place-items-center rounded-lg ${item.type==='contribution'?'bg-income/12 text-income':'bg-warn/12 text-warn'}`}><TrendingUp size={16}/></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold capitalize">{item.type}</p><p className="text-xs text-muted">{shortDate(item.date)}{item.description?` · ${item.description}`:''}</p></div><b className={item.type==='contribution'?'text-income':'text-warn'}>{item.type==='contribution'?'+':'−'}{money(item.amount)}</b><button onClick={()=>openEditEntry(item)} aria-label={`Edit ${item.type}`} className="action-icon-button"><Pencil size={14}/></button><button onClick={()=>deleteEntry(item)} disabled={busyId===item.id} aria-label={`Delete ${item.type}`} className="action-icon-button action-icon-button--danger"><Trash2 size={14}/></button></li>)}</ul>:<p className="py-8 text-center text-sm text-muted">No contribution or withdrawal records yet. The opening balance, if any, is carried forward separately.</p>}
        {history.total>history.pageSize&&<div className="mt-4 flex items-center justify-between border-t border-line pt-3"><p className="text-xs text-muted">Showing {(history.page-1)*history.pageSize+1}–{Math.min(history.page*history.pageSize,history.total)} of {history.total}</p><div className="flex gap-2"><button disabled={history.page<=1||historyLoading} onClick={()=>openHistory(historyGoal,historyPage-1)} className="btn-secondary" aria-label="Previous page"><ChevronLeft size={16}/>Previous</button><button disabled={history.page*history.pageSize>=history.total||historyLoading} onClick={()=>openHistory(historyGoal,historyPage+1)} className="btn-secondary" aria-label="Next page">Next<ChevronRight size={16}/></button></div></div>}
      </>}
    </section></div>}
    {entry&&historyGoal&&<div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/65 p-4"><section ref={entryDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="entry-dialog-title" className="rise my-auto w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-6"><div className="mb-4 flex items-start justify-between"><div><h3 id="entry-dialog-title" className="font-display text-lg font-semibold">{entry.mode==='new'?'Record balance change':'Edit balance change'}</h3><p className="mt-1 text-xs text-muted">Current goal balance: {money(historyGoal.saved_amount)}</p></div><button onClick={()=>setEntry(null)} aria-label="Close record form" className="btn-quiet"><X size={17}/></button></div><form onSubmit={saveEntry} className="space-y-4">{entryError&&<p role="alert" className="feedback-error">{entryError}</p>}<label className="block text-sm font-medium">Record type<select name="type" value={entryForm.type} onChange={changeEntry} className={INPUT}><option value="contribution">Contribution</option><option value="withdrawal">Withdrawal</option></select></label><label className="block text-sm font-medium">Amount<AmountInput name="amount" min="0.01" max="1000000000" step="0.01" value={entryForm.amount} onChange={changeEntry} required className={INPUT} placeholder="0.00"/></label><label className="block text-sm font-medium">Date<input name="date" type="date" value={entryForm.date} onChange={changeEntry} required className={INPUT}/></label><label className="block text-sm font-medium">Description <span className="text-muted">(optional)</span><textarea name="description" rows={2} maxLength={500} value={entryForm.description} onChange={changeEntry} className={`${INPUT} resize-y`}/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setEntry(null)} className="btn-secondary">Cancel</button><button type="submit" disabled={savingEntry} className="btn-primary">{savingEntry?'Saving…':'Save record'}</button></div></form></section></div>}
  </>
}
