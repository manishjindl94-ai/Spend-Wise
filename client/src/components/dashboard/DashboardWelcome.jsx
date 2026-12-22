import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card.jsx'
import PageHeader from '../ui/PageHeader.jsx'

export default function DashboardWelcome() {
  return <Card variant="purple" className="dashboard-welcome overflow-hidden p-5 sm:p-6">
    <PageHeader title="Overview" subtitle="A clear view of your recorded income, spending, and progress toward your goals."
      action={<Link to="/transactions" className="btn-primary">Review activity <ArrowUpRight size={15}/></Link>}/>
  </Card>
}
