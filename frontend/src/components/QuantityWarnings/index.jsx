import { fieldUnit } from "../../forms/fields";
import { QUANTITY_TEXT } from "./strings";
import "./style.css";

const NO_UNITS = {};

// The `warnings` of GET /batches/:id/verify: quantities that differ along one
// leg of the journey. They never change the integrity status, so they have
// their own box. `text` and `units` replace the English words.
export default function QuantityWarnings({
  warnings,
  text = QUANTITY_TEXT,
  units = NO_UNITS,
}) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <section className="quantity-warnings">
      <h2 className="quantity-warnings__title">{text.title}</h2>
      <p className="quantity-warnings__intro">{text.intro}</p>
      <ul className="quantity-warnings__list">
        {warnings.map(({ leg, check, earlier, later }) => {
          const unit = fieldUnit(earlier.detailsType, earlier.field);
          // Values come as "1200.00"; Number drops the empty decimals.
          const show = (n) => `${Number(n)} ${units[unit] || unit}`.trim();
          const difference = Number(later.value) - Number(earlier.value);
          const [earlierLabel, laterLabel] = text.values[check] || ["", ""];
          const rows = [
            [earlierLabel, show(earlier.value)],
            [laterLabel, show(later.value)],
            [
              difference < 0 ? text.less : text.more,
              show(Math.abs(difference).toFixed(2)),
            ],
          ];
          return (
            <li key={`${later.txHash}-${check}`}>
              <strong>{text.legs[leg] || leg}</strong>
              <dl className="quantity-warnings__values">
                {rows.map(([label, value], i) => (
                  <div key={i}>
                    <dt>{label}</dt>
                    <dd>
                      <bdi>{value}</bdi>
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
