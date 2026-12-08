import { t } from "../../../i18n";
import BarChart from "../../../components/BarChart";
import Card from "../../../components/Card";
import FilledGrid from "../../../components/FilledGrid";

// Overview charts, one card each: { title, data, unit, horizontal }.
export default function ChartGrid({ charts }) {
  return (
    <FilledGrid min={340} gap={16}>
      {charts.map((chart) => (
        <Card key={chart.title} title={chart.title}>
          <BarChart {...chart} emptyText={t("overview.noData")} />
        </Card>
      ))}
    </FilledGrid>
  );
}
