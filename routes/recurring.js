const express = require('express');
const { getDb, userRef, objectId, idString } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { validDate, amountValue } = require('../lib/validation');
const { processDueSchedules } = require('../services/recurringProcessor');
const router = express.Router();
const EXPENSE = ['Food','Transportation','Shopping','Education','Entertainment','Healthcare','Other'];
const INCOME = ['Salary','Freelance','Business','Investments','Rental Income','Other'];
const FREQUENCIES = ['daily','weekly','monthly','yearly'];
function validate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const amount = amountValue(body.amount, { min: .01 });
  const description = body.description == null ? null : typeof body.description === 'string' ? body.description.trim() : undefined;
  if (!['income','expense'].includes(body.type)) return { error: 'Choose income or expense as the transaction type.' };
  if (!title || title.length > 100) return { error: 'Title is required (max 100 characters).' };
  if (amount === null) return { error: 'Amount must be greater than 0 and no more than 1,000,000,000.' };
  if (!(body.type === 'income' ? INCOME : EXPENSE).includes(body.category)) return { error: `Choose a valid ${body.type} category.` };
  if (!FREQUENCIES.includes(body.frequency)) return { error: 'Choose a valid frequency.' };
  if (!validDate(body.start_date)) return { error: 'Enter a valid start date.' };
  const endDate = body.end_date || null;
  if (endDate && (!validDate(endDate) || endDate < body.start_date)) return { error: 'End date must be valid and on or after the start date.' };
  if (description === undefined || (description && description.length > 500)) return { error: 'Description must be 500 characters or fewer.' };
  const [anchorYear, anchorMonth, anchorDay] = body.start_date.split('-').map(Number);
  return { value: { type: body.type, title, amount, category: body.category, description: description || null, frequency: body.frequency, startDate: body.start_date, endDate, nextDueDate: body.start_date, anchorDay, anchorMonth, anchorYear } };
}
function serialize(row) { return { id: idString(row._id), type: row.type, title: row.title, amount: row.amount, category: row.category, description: row.description, frequency: row.frequency, start_date: row.startDate, end_date: row.endDate, next_due_date: row.nextDueDate, status: row.status, created_at: row.createdAt, updated_at: row.updatedAt }; }
router.get('/', asyncHandler(async (req,res)=>{ const userId=userRef(req.session.userId); const schedules=await getDb().collection('recurringTransactions').find({userId}).sort({status:1,nextDueDate:1,_id:1}).toArray(); res.json({schedules:schedules.map(serialize)}); }));
router.post('/', asyncHandler(async (req,res)=>{ const {value,error}=validate(req.body); if(error)return res.status(400).json({error}); const now=new Date(), userId=userRef(req.session.userId); const result=await getDb().collection('recurringTransactions').insertOne({...value,userId,status:'active',createdAt:now,updatedAt:now}); await processDueSchedules({scheduleId:result.insertedId}); const schedule=await getDb().collection('recurringTransactions').findOne({_id:result.insertedId,userId}); res.status(201).json({schedule:serialize(schedule)}); }));
router.put('/:id', asyncHandler(async(req,res)=>{ const id=objectId(req.params.id); if(!id)return res.status(400).json({error:'Invalid recurring schedule id.'}); const userId=userRef(req.session.userId), collection=getDb().collection('recurringTransactions'); const existing=await collection.findOne({_id:id,userId}); if(!existing)return res.status(404).json({error:'Recurring schedule not found.'}); const {value,error}=validate(req.body); if(error)return res.status(400).json({error}); const cadenceChanged=value.startDate!==existing.startDate||value.frequency!==existing.frequency; await collection.updateOne({_id:id,userId},{$set:{...value,nextDueDate:cadenceChanged?value.startDate:existing.nextDueDate,status:existing.status==='paused'?'paused':'active',updatedAt:new Date()}}); await processDueSchedules({scheduleId:id}); res.json({schedule:serialize(await collection.findOne({_id:id,userId}))}); }));
router.patch('/:id/status',asyncHandler(async(req,res)=>{ const id=objectId(req.params.id); if(!id)return res.status(400).json({error:'Invalid recurring schedule id.'}); const status=req.body?.status; if(!['active','paused'].includes(status))return res.status(400).json({error:'Status must be active or paused.'}); const userId=userRef(req.session.userId), collection=getDb().collection('recurringTransactions'), existing=await collection.findOne({_id:id,userId}); if(!existing)return res.status(404).json({error:'Recurring schedule not found.'}); if(existing.status==='completed'&&status==='active')return res.status(409).json({error:'This schedule is complete. Edit its dates to start it again.'}); await collection.updateOne({_id:id,userId},{$set:{status,updatedAt:new Date()}}); if(status==='active')await processDueSchedules({scheduleId:id}); res.json({schedule:serialize(await collection.findOne({_id:id,userId}))}); }));
router.delete('/:id',asyncHandler(async(req,res)=>{const id=objectId(req.params.id); if(!id)return res.status(400).json({error:'Invalid recurring schedule id.'}); const userId=userRef(req.session.userId), result=await getDb().collection('recurringTransactions').deleteOne({_id:id,userId}); if(!result.deletedCount)return res.status(404).json({error:'Recurring schedule not found.'}); res.json({ok:true});}));
module.exports=router; module.exports.validate=validate;
