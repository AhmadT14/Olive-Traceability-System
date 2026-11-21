import Button from "../../../components/Button";
import TxLink from "../../../components/TxLink";
import { useLanguage } from "../language/useLanguage";
import "./style.css";

const TONE = {
  verified: "good",
  mismatch: "bad",
  incomplete: "warn",
  unavailable: "warn",
};

// Reserving and releasing a pickup carry no record, so the consumer does not
// see them. These are the events that do.
const PROOF_EVENTS = new Set([
  "BatchCreated",
  "BatchListed",
  "BatchClaimed",
  "HandoverInitiated",
  "ReceiptConfirmed",
]);

// Overall result of GET /batches/:id/verify, with an expandable list of
// every recorded chain event (block and transaction) as proof.
export default function IntegrityBanner({
  verify,
  events: allEvents,
  integrity,
}) {
  const { text: TEXT } = useLanguage();
  const events = allEvents && allEvents.filter((e) => PROOF_EVENTS.has(e.name));
  if (verify.loading && !verify.data) {
    return (
      <div className="integrity integrity--checking" role="status">
        {TEXT.integrity.checking}...
      </div>
    );
  }

  const key = verify.data ? verify.data.integrityStatus : "unavailable";
  const info = TEXT.integrity[key] || TEXT.integrity.unavailable;

  return (
    <section className={`integrity integrity--${TONE[key] || "warn"}`}>
      <h2 className="integrity__title">{info.title}</h2>
      <p className="integrity__text">{info.text}</p>
      {verify.error && (
        <Button variant="secondary" onClick={verify.reload}>
          {TEXT.trace.retry}
        </Button>
      )}
      {events && events.length > 0 && (
        <details className="integrity__proof">
          <summary>{TEXT.integrity.proof}</summary>
          <div className="integrity__table">
            <table>
              <thead>
                <tr>
                  <th>{TEXT.integrity.step}</th>
                  <th>{TEXT.integrity.block}</th>
                  <th>{TEXT.integrity.result}</th>
                  <th>{TEXT.integrity.transaction}</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => {
                  const status = event.details
                    ? integrity.get(event.txHash.toLowerCase()) ||
                      "unverifiable"
                    : "none";
                  return (
                    <tr key={`${event.txHash}-${event.name}`}>
                      <td>{TEXT.events[event.name] || event.name}</td>
                      <td className="integrity__num">{event.blockNumber}</td>
                      <td>{TEXT.integrity.status[status] || status}</td>
                      <td>
                        <TxLink
                          hash={event.txHash}
                          copyText={TEXT.copy}
                          copiedText={TEXT.copied}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
