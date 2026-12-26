import { BriefcaseBusiness } from 'lucide-react'
import { Link } from 'react-router-dom'
export default function Brand({ light = false }: { light?: boolean }) {
  return <Link to="/" className={`brand ${light ? 'brand-light' : ''}`}><span className="brand-mark"><BriefcaseBusiness size={19} /></span><span>hire<span className="brand-ai">go</span></span></Link>
}
