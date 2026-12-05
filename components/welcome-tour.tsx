'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import AppLogo from '@/components/app-logo'

export type WelcomeTourStep = {
  title: string
  description: string
  targets: string[]
}

type Props = {
  userId: string
  scope: string
  steps: WelcomeTourStep[]
  disabled?: boolean
  onStepChange?: (step: number | null) => void
}

type Rect = { left: number; top: number; width: number; height: number }
type Position = { left: number; top: number; width: number; height: number }

const spotlightClass = 'welcome-tour-highlight-target'

function isVisible(element: HTMLElement) {
  const rect = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  return rect.width > 0 && rect.height > 0 &&
    rect.right > 0 && rect.bottom > 0 && rect.left < window.innerWidth && rect.top < window.innerHeight &&
    style.display !== 'none' && style.visibility !== 'hidden'
}

export default function WelcomeTour({ userId, scope, steps, disabled = false, onStepChange }: Props) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [mounted, setMounted] = useState(false)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<Position | null>(null)
  const tooltipRef = useRef<HTMLElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const onStepChangeRef = useRef(onStepChange)
  const disabledRef = useRef(disabled)
  onStepChangeRef.current = onStepChange
  disabledRef.current = disabled

  const storageKey = `hz-welcome-tour:${scope}:${userId}`
  const progressKey = `${storageKey}:progress`
  const currentStep = steps[step]

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (disabled || !userId || steps.length === 0) return
    let completed = false
    let savedStep: number | null = null
    try {
      completed = window.localStorage.getItem(storageKey) === 'completed'
    } catch {}
    if (!completed) {
      try {
        completed = window.sessionStorage.getItem(storageKey) === 'completed'
      } catch {}
    }
    if (completed) return

    try {
      const savedProgress = window.sessionStorage.getItem(progressKey)
      if (savedProgress !== null && /^\d+$/.test(savedProgress)) {
        const parsedStep = Number(savedProgress)
        if (parsedStep < steps.length) savedStep = parsedStep
      }
    } catch {}
    setStep(savedStep ?? 0)
    setOpen(true)
  }, [disabled, progressKey, steps.length, storageKey, userId])

  useEffect(() => {
    if (!open || disabledRef.current) return
    try {
      window.sessionStorage.setItem(progressKey, String(step))
    } catch {}
    onStepChangeRef.current?.(step)
    nextButtonRef.current?.focus()
  }, [open, progressKey, step])

  useEffect(() => {
    if (!disabled || !open) return
    onStepChangeRef.current?.(null)
    setOpen(false)
  }, [disabled, open])

  const finishTour = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey, 'completed')
    } catch {
      try {
        window.sessionStorage.setItem(storageKey, 'completed')
      } catch {
        // Continue if this browser blocks persistent storage.
      }
    }
    try {
      window.sessionStorage.removeItem(progressKey)
    } catch {}
    onStepChangeRef.current?.(null)
    setOpen(false)
  }, [progressKey, storageKey])

  useEffect(() => {
    if (!open || disabledRef.current) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finishTour()
    }
    window.addEventListener('keydown', closeOnEscape)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      document.body.style.overflow = previousOverflow
    }
  }, [finishTour, open])

  useEffect(() => {
    if (!open || !currentStep) {
      setTargetRect(null)
      return
    }

    let active = true
    let animationFrame = 0
    let target: HTMLElement | null = null
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure)
    const mutationObserver = new MutationObserver(scheduleMeasure)

    function findTarget() {
      for (const selector of currentStep.targets) {
        for (const element of document.querySelectorAll<HTMLElement>(selector)) {
          if (isVisible(element)) return element
        }
      }
      return null
    }

    function measure() {
      animationFrame = 0
      if (!active) return
      const nextTarget = findTarget()
      if (!nextTarget) {
        target?.classList.remove(spotlightClass)
        target = null
        resizeObserver?.disconnect()
        setTargetRect(null)
        return
      }
      if (target !== nextTarget) {
        target?.classList.remove(spotlightClass)
        target = nextTarget
        target.classList.add(spotlightClass)
        resizeObserver?.disconnect()
        resizeObserver?.observe(target)
        const rect = target.getBoundingClientRect()
        if (rect.top < 12 || rect.bottom > window.innerHeight - 12) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        }
      }
      const rect = target.getBoundingClientRect()
      const padding = 8
      const left = Math.max(4, rect.left - padding)
      const top = Math.max(4, rect.top - padding)
      const right = Math.min(window.innerWidth - 4, rect.right + padding)
      const bottom = Math.min(window.innerHeight - 4, rect.bottom + padding)
      const nextRect = { left, top, width: right - left, height: bottom - top }
      setTargetRect((previous) => {
        if (previous &&
          Math.abs(previous.left - nextRect.left) < 0.5 &&
          Math.abs(previous.top - nextRect.top) < 0.5 &&
          Math.abs(previous.width - nextRect.width) < 0.5 &&
          Math.abs(previous.height - nextRect.height) < 0.5) return previous
        return nextRect
      })
    }

    function scheduleMeasure() {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(measure)
    }

    const updateViewport = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    updateViewport()
    mutationObserver.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', scheduleMeasure)
    window.addEventListener('resize', updateViewport)
    window.addEventListener('scroll', scheduleMeasure, true)
    scheduleMeasure()

    return () => {
      active = false
      if (animationFrame) window.cancelAnimationFrame(animationFrame)
      target?.classList.remove(spotlightClass)
      resizeObserver?.disconnect()
      mutationObserver.disconnect()
      window.removeEventListener('resize', scheduleMeasure)
      window.removeEventListener('resize', updateViewport)
      window.removeEventListener('scroll', scheduleMeasure, true)
    }
  }, [currentStep, open])

  useLayoutEffect(() => {
    const tooltip = tooltipRef.current
    if (!open || !tooltip || viewport.width === 0 || viewport.height === 0) return
    const tooltipRect = tooltip.getBoundingClientRect()
    const margin = 12
    const gap = 16
    const minLeft = margin
    const maxLeft = Math.max(margin, viewport.width - tooltipRect.width - margin)
    const minTop = margin
    const maxTop = Math.max(margin, viewport.height - tooltipRect.height - margin)
    let left = (viewport.width - tooltipRect.width) / 2
    let top = (viewport.height - tooltipRect.height) / 2

    if (targetRect) {
      const rightSpace = viewport.width - targetRect.left - targetRect.width - margin
      const leftSpace = targetRect.left - margin
      const fitsRight = rightSpace >= tooltipRect.width + gap
      const fitsLeft = leftSpace >= tooltipRect.width + gap
      if (fitsRight) {
        left = targetRect.left + targetRect.width + gap
      } else if (fitsLeft) {
        left = targetRect.left - tooltipRect.width - gap
      } else {
        left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2
      }

      const centeredTop = targetRect.top + targetRect.height / 2 - tooltipRect.height / 2
      if (fitsRight || fitsLeft) {
        top = centeredTop
      } else if (viewport.height - targetRect.top - targetRect.height >= tooltipRect.height + gap) {
        top = targetRect.top + targetRect.height + gap
      } else if (targetRect.top >= tooltipRect.height + gap) {
        top = targetRect.top - tooltipRect.height - gap
      }
    }
    const nextPosition = {
      left: Math.min(maxLeft, Math.max(minLeft, left)),
      top: Math.min(maxTop, Math.max(minTop, top)),
      width: tooltipRect.width,
      height: tooltipRect.height,
    }
    setTooltipPosition((previous) => previous &&
      Math.abs(previous.left - nextPosition.left) < 0.5 &&
      Math.abs(previous.top - nextPosition.top) < 0.5 &&
      Math.abs(previous.width - nextPosition.width) < 0.5 &&
      Math.abs(previous.height - nextPosition.height) < 0.5 ? previous : nextPosition)
  }, [open, step, targetRect, viewport])

  function nextStep() {
    if (step === steps.length - 1) {
      finishTour()
      return
    }
    setStep((current) => current + 1)
  }

  function containTabFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== 'Tab') return
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  if (!mounted || !open || disabled || !currentStep) return null

  const tooltipStyle = tooltipPosition
    ? { left: `${tooltipPosition.left}px`, top: `${tooltipPosition.top}px` }
    : { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }
  const holePath = targetRect
    ? `M ${targetRect.left} ${targetRect.top} H ${targetRect.left + targetRect.width} V ${targetRect.top + targetRect.height} H ${targetRect.left} Z`
    : ''
  const dimPath = `M 0 0 H ${viewport.width} V ${viewport.height} H 0 Z ${holePath}`
  const connector = targetRect && tooltipPosition ? (() => {
    const targetCenter = { x: targetRect.left + targetRect.width / 2, y: targetRect.top + targetRect.height / 2 }
    const tooltipCenter = { x: tooltipPosition.left + tooltipPosition.width / 2, y: tooltipPosition.top + tooltipPosition.height / 2 }
    const dx = tooltipCenter.x - targetCenter.x
    const dy = tooltipCenter.y - targetCenter.y
    if (dx === 0 && dy === 0) return null
    const targetEdge = Math.min(
      dx === 0 ? Infinity : targetRect.width / 2 / Math.abs(dx),
      dy === 0 ? Infinity : targetRect.height / 2 / Math.abs(dy),
    )
    const tooltipEdge = Math.min(
      dx === 0 ? Infinity : tooltipPosition.width / 2 / Math.abs(dx),
      dy === 0 ? Infinity : tooltipPosition.height / 2 / Math.abs(dy),
    )
    return {
      x1: targetCenter.x + dx * targetEdge,
      y1: targetCenter.y + dy * targetEdge,
      x2: tooltipCenter.x - dx * tooltipEdge,
      y2: tooltipCenter.y - dy * tooltipEdge,
    }
  })() : null

  return createPortal(<>
    <svg className="welcome-tour-dim" viewBox={`0 0 ${viewport.width} ${viewport.height}`} aria-hidden="true">
      <path d={dimPath} fill="#111827b8" fillRule="evenodd" />
      {connector && <line {...connector} stroke="#f4d68a" strokeWidth="2" strokeDasharray="4 5" />}
      {targetRect && <rect
        x={targetRect.left}
        y={targetRect.top}
        width={targetRect.width}
        height={targetRect.height}
        rx="10"
        fill="none"
        stroke="#f4d68a"
        strokeWidth="2"
      />}
    </svg>
    <section
      className="welcome-tour-tooltip"
      ref={tooltipRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tour-title"
      aria-describedby="welcome-tour-description"
      style={tooltipStyle}
      onKeyDown={containTabFocus}
    >
      <header className="welcome-tour-tooltip-header">
        <div className="welcome-tour-brand"><AppLogo className="welcome-tour-brand-logo" size={32} /><span><strong>HZ Events</strong><small>Guided workspace tour</small></span></div>
        <button type="button" className="welcome-tour-skip" onClick={finishTour}>Skip</button>
      </header>
      <div className="welcome-tour-progress">
        <div className="welcome-tour-progress-label"><span>Step {step + 1} of {steps.length}</span><span>{Math.round(((step + 1) / steps.length) * 100)}%</span></div>
        <div className="welcome-tour-progress-track" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-label="Tour progress">
          <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="welcome-tour-content" key={step}>
        <div className="welcome-tour-eyebrow">YOUR WORKSPACE</div>
        <h2 id="welcome-tour-title">{currentStep.title}</h2>
        <p id="welcome-tour-description">{currentStep.description}</p>
        {!targetRect && <small className="welcome-tour-target-note">The highlighted area is loading. You can continue the tour.</small>}
      </div>
      <footer className="welcome-tour-footer">
        {step > 0
          ? <button type="button" className="workspace-outline" onClick={() => setStep((current) => current - 1)}><ArrowLeft size={15} /> Back</button>
          : <span className="welcome-tour-step-count">{steps.length} guided steps</span>}
        <button type="button" className="workspace-primary" onClick={nextStep} ref={nextButtonRef}>
          {step === steps.length - 1 ? <><Check size={15} /> Complete</> : <>Next <ArrowRight size={15} /></>}
        </button>
      </footer>
    </section>
  </>, document.body)
}
