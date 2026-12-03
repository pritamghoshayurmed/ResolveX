import { DonutPanel, Donut, type DonutDatum } from "./Donut"

export function ChannelChart({
  channels,
  index = 0,
}: {
  channels: DonutDatum[]
  index?: number
}) {
  return (
    <DonutPanel title="Support Channels" index={index}>
      <Donut
        data={channels}
        total={channels.reduce((a, d) => a + d.value, 0)}
        centerLabel="Total"
      />
    </DonutPanel>
  )
}

export function TicketStatus({
  statuses,
  index = 0,
}: {
  statuses: DonutDatum[]
  index?: number
}) {
  return (
    <DonutPanel title="Conversation Status" index={index}>
      <Donut
        data={statuses}
        total={statuses.reduce((a, d) => a + d.value, 0)}
        centerLabel="Conversations"
      />
    </DonutPanel>
  )
}
