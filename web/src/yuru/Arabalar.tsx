import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { aracCiz, aracKur } from '../sim/araclar'
import type { Tasitim } from './surus'
import { useFilo } from './tasitlar'

function Araba({ t }: { t: Tasitim }) {
  const kok = useMemo(() => aracKur(t.model, t.renk), [t])
  useFrame(() => aracCiz(kok, t))
  return <primitive object={kok} />
}
/** Oyuncunun kullandığı ve bıraktığı arabalar (jetleri Ucaklar.tsx çizer). */
export function Arabalar() {
  const filo = useFilo((s) => s.filo)
  return <>{filo.filter((t) => t.tur === 'araba').map((t) => <Araba key={t.id} t={t} />)}</>
}
