'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'

export function FinderInput({ examples, ...props }: ComponentProps<typeof Input> & { examples: readonly string[] }) {
  const [placeholder, setPlaceholder] = useState(examples[0])
  const [editing, setEditing] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: ReturnType<typeof setTimeout>
    let index = 0
    let length = examples[0].length
    let erasing = true
    function tick() {
      if (motion.matches || editing || field.current?.value || document.hidden) return
      length += erasing ? -1 : 1
      setPlaceholder(examples[index].slice(0, length))
      if (length === 0) {
        index = (index + 1) % examples.length
        erasing = false
      } else if (length === examples[index].length) {
        erasing = true
        timer = setTimeout(tick, 2400)
        return
      }
      timer = setTimeout(tick, erasing ? 50 : 100)
    }
    function restart() {
      clearTimeout(timer)
      index = 0
      length = examples[0].length
      erasing = true
      setPlaceholder(examples[0])
      timer = setTimeout(tick, 3200)
    }
    restart()
    motion.addEventListener('change', restart)
    document.addEventListener('visibilitychange', restart)
    return () => {
      clearTimeout(timer)
      motion.removeEventListener('change', restart)
      document.removeEventListener('visibilitychange', restart)
    }
  }, [editing, examples])
  return <Input {...props} ref={field} placeholder={editing ? examples[0] : placeholder}
    onFocus={() => setEditing(true)} onBlur={() => setEditing(false)} />
}
