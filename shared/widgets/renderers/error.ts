import { Canvas, CommonOptions } from "../core/canvas"
import { V, TYPE } from "../core/theme"
import { text, wrap } from "../core/svg"
import { sketchRect } from "../core/components"

/** A friendly, on-brand error card (still a valid image, so READMEs never show a broken icon). */
export const renderError = (title: string, message: string, o: CommonOptions, label?: string) => {
    const W = o.width
    const lines = wrap(message, W - 90, TYPE.body, 3)
    const height = 58 + 30 + lines.length * 20 + 30
    const c = new Canvas({ widget: "error", title, icon: "issue", label, width: W, height, options: { ...o, hideTitle: false } })
    const { x, y, w } = c.content
    return c.render([
        sketchRect(c, x, y + 4, w, lines.length * 20 + 26, { stroke: V.bad, strokeWidth: 2, rx: 8, fill: V.card }),
        text("!", { x: x + 22, y: y + 26 + (lines.length - 1) * 10, "font-size": 26, "text-anchor": "middle", style: `fill:${V.bad}` }),
        ...lines.map((l, i) => text(l, { x: x + 44, y: y + 24 + i * 20, "font-size": TYPE.body })),
    ])
}
