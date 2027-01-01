/** Chat text with ``` blocks and `inline code`. Rendered as text, never HTML. */
export default function MessageText({ text }: { text: string }) {
  return (
    <>
      {text.split('```').map((part, i) => {
        if (i % 2 === 1) {
          const code = part.replace(/^[\w+#.-]*\n/, '').replace(/\n$/, '')
          return (
            <pre key={i} className="my-2 overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-sm leading-relaxed text-neutral-100">
              <code>{code}</code>
            </pre>
          )
        }
        return (
          <span key={i} className="whitespace-pre-wrap break-words">
            {part.split(/(^#{1,6} .+$|`[^`\n]+`|\*\*[^*\n]+\*\*)/m).map((piece, j) => {
              if (/^#{1,6} .+$/.test(piece)) return <strong key={j}>{piece.replace(/^#+ /, '').replace(/[`*]{1,2}/g, '')}</strong>
              if (/^`.+`$/.test(piece)) return <code key={j} className="rounded bg-neutral-800 px-1 font-mono text-[0.9em]">{piece.slice(1, -1)}</code>
              if (/^\*\*.+\*\*$/.test(piece)) return <strong key={j}>{piece.slice(2, -2)}</strong>
              return piece
            })}
          </span>
        )
      })}
    </>
  )
}
