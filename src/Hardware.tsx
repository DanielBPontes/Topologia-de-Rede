import { memo } from 'react'
import { Activity, Box, Camera, Cloud, Computer, Cpu, HardDrive, Laptop, Network, PanelsTopLeft, Phone, Printer, Router, Server, Shield, Wifi, Zap } from 'lucide-react'
import type { Kind, Model } from './domain'

export const kindIcons = {
  isp: Cloud, router: Router, switch: Network, firewall: Shield, pc: Computer, laptop: Laptop, server: Server,
  printer: Printer, ap: Wifi, phone: Phone, pbx: PanelsTopLeft, camera: Camera, nvr: Activity,
  ups: Zap, rack: Server, patch: Network, nas: HardDrive, iot: Cpu, generic: Box,
}

const lights = (count: number, start: number, y: number, step = 5) => Array.from({ length: count }, (_, i) =>
  <circle key={i} cx={start + i * step} cy={y} r="0.8" fill={i % 3 === 1 ? '#66a3f4' : '#5de0b3'} opacity={i % 4 === 0 ? 0.4 : 0.92} />,
)
const jacks = (count: number, start: number, y: number, step: number, width: number) => Array.from({ length: count }, (_, i) =>
  <g key={i}><rect x={start + i * step} y={y} width={width} height="5" rx=".5" fill="#172234" stroke="#6d819d" strokeWidth=".48" /><path d={`M${start + i * step + 1} ${y + 1}h${width - 2}`} stroke="#bc9d63" strokeWidth=".55" /></g>,
)

export const Hardware = memo(function Hardware({ kind, compact = false }: { kind: Kind; compact?: boolean }) {
  let artwork
  switch (kind) {
    case 'isp':
      artwork = <><path d="M19 34h39a10 10 0 0 0 1-20 14 14 0 0 0-26-5 11 11 0 0 0-16 7 9 9 0 0 0 2 18Z" fill="#172e51" stroke="#5e9fee" strokeWidth="1.5" /><path d="M25 21h8l4 5h12l4-5h6m-21 5v5" fill="none" stroke="#78b6fa" strokeWidth="1.2" /><circle cx="25" cy="21" r="2" fill="#91c4fe" /><circle cx="59" cy="21" r="2" fill="#91c4fe" /><path d="M33 37h14" stroke="#3f72aa" strokeLinecap="round" /></>
      break
    case 'router':
      artwork = <><path d="M13 17 20 9h42l7 8v13l-5 4H17l-4-4Z" fill="#687786" stroke="#a3b5c5" /><path d="M13 17 20 9h42l7 8Z" fill="#d2d8d9" /><path d="M18 19h47v11H18z" fill="#a7b3bd" /><path d="M24 13h25m-23 2h19" stroke="#7d8c97" strokeWidth=".65" /><path d="M14 32h8m39 0h7" stroke="#e0e4e6" strokeWidth=".75" />{jacks(5, 24, 22, 7.4, 6)}<circle cx="20" cy="27" r="1.2" fill="#63e8aa" /></>
      break
    case 'switch':
      artwork = <><path d="m5 19 9-7h53l8 7v11H5Z" fill="#3b4c61" stroke="#8497b0" strokeWidth=".7" /><path d="m5 19 9-7h53l8 7Z" fill="#71849c" /><path d="M6 20h68v9H6Z" fill="#a3b1c3" /><path d="M10 14h17m20 1h17" stroke="#a9b8ca" strokeWidth=".7" />{jacks(12, 12, 22, 4.7, 3.8)}{lights(2, 69, 26, 3)}<path d="M7 31h66" stroke="#253548" strokeWidth="2" /></>
      break
    case 'firewall':
      artwork = <><path d="m8 17 7-7h49l8 7v14H8Z" fill="#384667" stroke="#7f91b6" /><path d="m8 17 7-7h49l8 7Z" fill="#687b9b" /><path d="M13 21h12v6H13z" fill="#1d293d" />{lights(3, 15, 24, 4)}{jacks(7, 32, 22, 5, 4)}<path d="M10 32h60" stroke="#526586" strokeWidth="1.1" /></>
      break
    case 'pc':
      artwork = <><rect x="14" y="6" width="43" height="27" rx="2" fill="#35475d" stroke="#8da4bf" strokeWidth="1.2" /><rect x="17" y="9" width="37" height="20" rx="1" fill="#152744" /><path d="m18 25 14-13h9L25 28h-7Z" fill="#2a4773" /><path d="M31 34h9v4h8v2H23v-2h8Z" fill="#7f95b1" /><rect x="59" y="12" width="12" height="27" rx="1.5" fill="#485b73" stroke="#8ba0b8" /><path d="M62 17h6m-6 3h6m-6 3h6m-6 11h6" stroke="#182a42" strokeWidth="1.1" /><circle cx="65" cy="29" r="1.15" fill="#66d9ac" /></>
      break
    case 'laptop':
      artwork = <><path d="M17 31V10a2 2 0 0 1 2-2h42a2 2 0 0 1 2 2v21" fill="#506786" stroke="#92a9c6" /><rect x="21" y="12" width="38" height="16" rx="1" fill="#1c365a" /><path d="m21 24 16-12h12L28 28h-7Z" fill="#34527b" /><path d="m17 31-9 6 3 2h58l3-2-9-6Z" fill="#849bb6" stroke="#bad0e4" strokeWidth=".6" /><path d="M34 36h12" stroke="#384d66" /></>
      break
    case 'server':
      artwork = <><path d="m5 15 8-6h55l7 6v17H5Z" fill="#4f5d73" stroke="#7a8ea9" /><path d="m5 15 8-6h55l7 6Z" fill="#657791" /><rect x="8" y="17" width="64" height="13" rx="1" fill="#222f43" />{Array.from({ length: 8 }, (_, i) => <g key={i}><rect x={12 + i * 6.2} y="19" width="5" height="9" rx=".6" fill="#41546e" stroke="#74869d" strokeWidth=".4" /><path d={`M${13 + i * 6.2} 22h3`} stroke="#141d2f" /><circle cx={14.5 + i * 6.2} cy="26" r=".6" fill="#7bd2ad" /></g>)}<rect x="63" y="19" width="6" height="6" rx=".8" fill="#284e7a" /><circle cx="66" cy="22" r="1.1" fill="#93cbff" /><path d="M10 33h60" stroke="#708cab" /></>
      break
    case 'nas':
      artwork = <><path d="m20 11 7-5h33l5 6v25H20Z" fill="#44576e" stroke="#8298b3" /><path d="m20 11 7-5h33l5 6Z" fill="#7d91aa" />{[0, 1, 2, 3].map(i => <g key={i}><rect x={24 + i * 7} y="15" width="6" height="18" rx="1" fill="#25364d" stroke="#6a819f" strokeWidth=".5" /><path d={`M${25.5 + i * 7} 29h3`} stroke="#8ba4c1" /></g>)}{lights(2, 59, 19, 3)}<path d="M57 30h5" stroke="#92a9c1" /></>
      break
    case 'printer':
      artwork = <><path d="M25 6h31v20H25Z" fill="#d1d9e1" stroke="#899fb5" /><path d="M30 11h17m-17 4h21" stroke="#7d94aa" strokeWidth="1.2" /><path d="M17 18h46l5 7v10H12V25Z" fill="#7188a4" stroke="#a4b9ce" /><path d="M16 25h48v8H16Z" fill="#9cafc2" /><path d="M25 30h31v6H25Z" fill="#435670" /><path d="M29 32h23v7H29Z" fill="#c6d4e2" stroke="#879db4" /><circle cx="59" cy="28" r="1.2" fill="#48d5a2" /></>
      break
    case 'ap':
      artwork = <><path d="M15 21v5c0 7 11 12 25 12s25-5 25-12v-5Z" fill="#7489a4" stroke="#b4c6d9" /><ellipse cx="40" cy="21" rx="25" ry="13" fill="#b9c9d8" stroke="#d2e0ed" /><ellipse cx="40" cy="21" rx="11" ry="6" fill="#9cb7d5" stroke="#75a9ed" strokeWidth="1" /><ellipse cx="40" cy="21" rx="8.5" ry="4.3" fill="#b9ccde" stroke="#8abef8" strokeWidth=".7" /><path d="M34 33c4 1 8 1 12 0" stroke="#589afa" strokeWidth="1.5" strokeLinecap="round" /></>
      break
    case 'camera':
      artwork = <><path d="m48 24 8 9h11v4H53L41 25Z" fill="#849bb6" stroke="#a8bdd4" strokeWidth=".8" /><path d="m17 12 36-6 12 7-5 13-32 6-13-8Z" fill="#a9bdcf" stroke="#d0dbe4" strokeWidth=".9" /><path d="m17 12 36-6 12 7-37 7Z" fill="#d5dfe7" /><path d="m15 14 13 7v11l-13-8Z" fill="#283d57" /><ellipse cx="21" cy="22" rx="3.2" ry="4.2" fill="#6b9ed5" stroke="#9dc6f1" strokeWidth=".7" /><path d="m34 23 19-4" stroke="#7892ad" strokeWidth=".8" /></>
      break
    case 'phone':
      artwork = <><path d="m24 10 29-3 13 28-41 4-10-10Z" fill="#586f8b" stroke="#90a7c2" /><path d="m29 12 20-2 4 7-22 2Z" fill="#76b4db" stroke="#26374b" /><path d="m20 9 7 2-3 11 5 12-7 4-6-4-4-13 3-9Z" fill="#344962" stroke="#7893b2" />{[0, 1, 2].map(i => <path key={i} d={`M${36 + i * 2} ${22 + i * 4}l17-2`} stroke="#1d3148" strokeWidth="2" strokeDasharray="3 2" />)}</>
      break
    case 'rack':
      artwork = <><path d="m29 6 7-4h23l-7 4v35H29Z" fill="#35475f" stroke="#7a91ad" /><path d="m52 6 7-4v34l-7 5Z" fill="#5c7391" stroke="#7a91ad" /><rect x="32" y="9" width="17" height="28" rx="1" fill="#152238" stroke="#748da9" strokeWidth=".6" />{[0, 1, 2, 3, 4].map(i => <rect key={i} x="34" y={11 + i * 5} width="13" height="3" rx=".5" fill="#536b8a" />)}{lights(3, 44, 12.5, 0)}</>
      break
    case 'ups':
      artwork = <><path d="m27 7 8-4h22l6 5v29H27Z" fill="#435670" stroke="#8aa0be" /><path d="m27 7 8-4h22l6 5H42Z" fill="#677e9b" /><path d="M43 9h18v27H43Z" fill="#304057" /><rect x="31" y="12" width="9" height="9" rx="1.5" fill="#172a40" stroke="#657c9b" /><path d="m36 13-2 4h2l-1 3 3-4h-2Z" fill="#80dbb0" /><path d="M46 15h12m-12 4h12m-12 4h12m-12 4h12m-12 4h12" stroke="#66819f" strokeWidth=".6" /></>
      break
    default:
      artwork = <><path d="m8 17 8-7h48l8 7v15H8Z" fill="#3e526b" stroke="#8099ba" /><path d="m8 17 8-7h48l8 7Z" fill="#7087a3" /><rect x="12" y="20" width="56" height="9" rx=".7" fill="#283a51" />{kind === 'patch' ? jacks(12, 14, 22, 4.4, 3.5) : <>{lights(5, 17, 25, 5)}<path d="M43 22h20m-20 4h20" stroke="#647c9a" strokeWidth=".8" strokeDasharray="2 1" /></>}</>
  }
  return <svg className={compact ? 'hardware compact' : 'hardware'} viewBox="0 0 80 44" fill="none" aria-hidden="true">{artwork}</svg>
})

export function EquipmentArt({ model, side = 'front' }: { model: Model; side?: 'front' | 'rear' }) {
  const image = side === 'front' ? model.front : model.rear
  const physical = ['router', 'switch', 'patch', 'firewall'].includes(model.kind)
  if (image) return <img className="equipment-image" src={image} alt={`${model.name}, vista ${side === 'front' ? 'frontal' : 'traseira'}`} draggable={false} />
  if (!physical) return <div className="equipment-picture"><Hardware kind={model.kind} /></div>
  if (side === 'rear') return <div className="equipment-rear"><i /><span>DC IN</span><b /><small>{model.vendor}</small></div>
  const router = model.kind === 'router'
  return <svg className="equipment-image" viewBox="0 0 320 120" preserveAspectRatio="none" role="img" aria-label={`Ilustração frontal de ${model.name}`}>
    <path d="M21 38 41 20h241l20 18v57l-8 6H24l-9-6V49Z" fill={router ? '#8c98a3' : '#3c4d63'} stroke={router ? '#adb8be' : '#657b99'} />
    <path d="M21 38 41 20h241l20 18Z" fill={router ? '#d5dadd' : '#737f94'} />
    <path d="M20 39h278v53H20Z" fill={router ? '#b5bec4' : '#52647b'} />
    <path d="M39 38h251" stroke={router ? '#e9ecee' : '#8d9aac'} opacity=".9" />
    <path d="M24 91h270m-263 6h249" stroke="#202d3d" opacity=".55" />
    <text x="40" y="32" fontSize="7.5" fill={router ? '#363f47' : '#e1e8ee'} fontWeight="800" fontFamily="sans-serif">{model.vendor}</text>
    <text x="279" y="32" fontSize="6.5" textAnchor="end" fill={router ? '#525e69' : '#e0e8ef'} fontFamily="monospace">{model.model}</text>
    <rect x="19" y="56" width="11" height="19" rx="2" fill={router ? '#7e8b95' : '#354559'} />
    <circle cx="24.5" cy="62" r="2" fill="#3ee0ad" />
    <circle cx="24.5" cy="69" r="1.5" fill="#d1eeda" />
    <path d="M33 45h253m-253 40h253" stroke={router ? '#9da9b0' : '#425368'} strokeWidth=".75" />
  </svg>
}
