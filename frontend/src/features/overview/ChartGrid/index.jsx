import BarChart from "../../../components/BarChart";
import Card from "../../../components/Card";
import CardGrid from "../../../components/CardGrid";
import { TEXT } from "../strings";

// Overview charts, one card each: { title, data, unit, horizontal }.
export default function ChartGrid({ charts }) {
  return (
    <CardGrid>
      {charts.map((chart) => (
        <Card key={chart.title} title={chart.title}>
          <BarChart {...chart} emptyText={TEXT.noData} />
        </Card>
      ))}
    </CardGrid>
  );
}
