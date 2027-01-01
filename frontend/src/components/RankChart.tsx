import { Bar, BarChart, ChartTooltip, Grid } from '@bklit/ui'
import '@bklit/ui/styles.css'
import FileLink from './FileLink'

const ROW = 40
const BAR = 18

interface Props {
  /** What the numbers mean, shown in the tooltip. */
  unit: string
  data: Array<{ name: string; value: number }>
}

/** Ranked bars. Names and numbers are real text, so file names stay clickable. */
export default function RankChart({ unit, data }: Props) {
  return (
    <div className="grid grid-cols-[minmax(0,11rem)_1fr_2rem] items-start gap-x-3 sm:grid-cols-[minmax(0,16rem)_1fr_2rem]">
      <ul>
        {data.map((d) => (
          <li key={d.name} className="flex items-center" style={{ height: ROW }}>
            <FileLink file={d.name} short className="truncate" />
            <span className="sr-only">: {d.value}</span>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" style={{ height: data.length * ROW, marginTop: (ROW - BAR) / 2 }}>
        <BarChart data={data.map((d) => ({ name: d.name, [unit]: d.value }))} orientation="horizontal" aspectRatio="auto" className="h-full" barGap={0} barWidth={BAR} margin={{ top: 0, right: 0, bottom: 0, left: 0 }} animationDuration={400}>
          <Grid horizontal={false} vertical />
          <Bar dataKey={unit} lineCap={4} />
          <ChartTooltip />
        </BarChart>
      </div>
      <div aria-hidden="true">
        {data.map((d) => <p key={d.name} className="flex items-center justify-end font-semibold text-white" style={{ height: ROW }}>{d.value}</p>)}
      </div>
    </div>
  )
}
