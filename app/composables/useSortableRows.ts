import type { Ref } from 'vue'

interface Drag {
  from: number
  to: number
  /** How far the held row has moved from its place, in px. */
  offset: number
  /** True while the row glides into its new place after being let go. */
  settling: boolean
}

const CONTROLS = 'a, button, input, select, textarea, label, [role="switch"]'
/** Pointer travel before a press counts as a drag, and the distance from the screen edge that starts scrolling. */
const THRESHOLD = 4
const EDGE = 56
const SETTLE_MS = 160

/**
 * Drag and drop for a list of table rows. Bind `row(i)` on each <tr> and put a <SettingsDragHandle> in it.
 * A mouse can drag from any empty part of the row; touch drags from the handle only, so swiping still scrolls the page.
 * `save` runs once per move with the list already in its new order, and returns whether it was stored.
 */
export function useSortableRows<T extends { id: number, label?: string }>(rows: Ref<T[]>, save: () => Promise<boolean>, isBusy: () => boolean) {
  const drag = ref<Drag | null>(null)
  /** Read out by screen readers once a move is saved or fails. */
  const announcement = ref('')
  let stop: (() => void) | undefined
  /** How far the other rows step aside: up when the held row passes below them, down when it passes above. */
  let gap = { up: 0, down: 0 }

  async function commit(from: number, to: number) {
    if (from === to) {
      return
    }
    const list = [...rows.value]
    const [moved] = list.splice(from, 1)
    list.splice(to, 0, moved!)
    rows.value = list
    const label = moved!.label ?? 'Row'
    announcement.value = await save() ? `${label} moved to position ${to + 1} of ${list.length}.` : `${label} was not moved.`
  }

  function start(e: PointerEvent, from: number) {
    const target = e.target as HTMLElement
    const onHandle = target.closest('[data-drag-handle]') !== null
    if (e.button !== 0 || drag.value || stop || isBusy() || rows.value.length < 2 || (!onHandle && (e.pointerType !== 'mouse' || target.closest(CONTROLS)))) {
      return
    }
    const boxes = Array.from((e.currentTarget as HTMLElement).parentElement!.children, (el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY }
    })
    const own = boxes[from]!
    gap = { up: boxes[from + 1] ? boxes[from + 1]!.top - own.top : 0, down: boxes[from - 1] ? own.bottom - boxes[from - 1]!.bottom : 0 }
    const startY = e.clientY + window.scrollY
    let clientY = e.clientY
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const userSelect = document.body.style.userSelect
    document.body.style.userSelect = 'none'

    function update() {
      const moved = clientY + window.scrollY - startY
      if (drag.value || Math.abs(moved) >= THRESHOLD) {
        const offset = Math.min(boxes.at(-1)!.bottom - own.bottom, Math.max(boxes[0]!.top - own.top, moved))
        let to = from
        while (to < boxes.length - 1 && own.bottom + offset > (boxes[to + 1]!.top + boxes[to + 1]!.bottom) / 2) {
          to++
        }
        while (to > 0 && to <= from && own.top + offset < (boxes[to - 1]!.top + boxes[to - 1]!.bottom) / 2) {
          to--
        }
        drag.value = { from, to, offset, settling: false }
      }
    }
    /** Runs every frame so the row keeps up while the page scrolls under a still pointer. */
    function track() {
      const edge = clientY < EDGE ? -1 : clientY > window.innerHeight - EDGE ? 1 : 0
      if (edge && drag.value) {
        window.scrollBy(0, edge * 8)
      }
      update()
      frame = requestAnimationFrame(track)
    }

    function release() {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
      document.body.style.userSelect = userSelect
    }
    function settle(to: number) {
      release()
      if (!drag.value) {
        stop = undefined
        return
      }
      const offset = to > from ? boxes[to]!.bottom - own.bottom : boxes[to]!.top - own.top
      drag.value = { from, to, offset, settling: true }
      timer = setTimeout(() => {
        drag.value = null
        stop = undefined
        commit(from, to)
      }, SETTLE_MS)
    }
    function onMove(ev: PointerEvent) {
      if (ev.pointerId === e.pointerId) {
        clientY = ev.clientY
      }
    }
    function onUp(ev: PointerEvent) {
      if (ev.pointerId === e.pointerId) {
        clientY = ev.clientY
        update()
        settle(drag.value?.to ?? from)
      }
    }
    function onCancel(ev: PointerEvent) {
      if (ev.pointerId === e.pointerId) {
        settle(from)
      }
    }
    function onKey(ev: KeyboardEvent) {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        settle(from)
      }
    }

    stop = () => {
      release()
      clearTimeout(timer)
      drag.value = null
      stop = undefined
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey, true)
    frame = requestAnimationFrame(track)
  }

  function shift(i: number, d: Drag): number {
    if (i === d.from) {
      return d.offset
    }
    if (i > d.from && i <= d.to) {
      return -gap.up
    }
    return i < d.from && i >= d.to ? gap.down : 0
  }

  /** Attributes for the <tr> at position `i`. */
  function row(i: number) {
    const d = drag.value
    const isHeld = d?.from === i
    return {
      onPointerdown: (e: PointerEvent) => start(e, i),
      style: d ? { transform: `translateY(${shift(i, d)}px)` } : undefined,
      class: [
        // The table draws collapsed borders itself and leaves them behind, so moving rows carry their own line.
        d ? 'cursor-grabbing border-transparent!' : 'cursor-grab',
        d && !isHeld ? 'shadow-[inset_0_1px_0_#E6E8EC]' : '',
        d && (!isHeld || d.settling) ? 'transition-transform duration-150 motion-reduce:transition-none' : '',
        isHeld ? 'relative z-10 bg-white shadow-[0_6px_20px_rgba(11,11,12,0.22)]' : ''
      ]
    }
  }

  /** Keyboard move from the handle. Keeps focus on it, since moving the row in the page drops focus. */
  async function step(i: number, dir: -1 | 1, handle: HTMLElement) {
    const to = i + dir
    if (isBusy() || drag.value || to < 0 || to >= rows.value.length) {
      return
    }
    const saved = commit(i, to)
    await nextTick()
    handle.focus()
    await saved
  }

  onBeforeUnmount(() => stop?.())

  return { row, step, announcement }
}
