import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "../context/LanguageContext";
import { NativeBooking } from "../components/NativeBooking";
import { sessionRates } from "../config/pricing";
import { configureScenario } from "./booking-fixture";
import { ActionButton, Check, ChoiceGroup, Field } from "./controls";
import tokenStyles from "./tokens.css?raw";
import "./catalogue.css";

const views = { workflow: "Booking", components: "Components", tokens: "Tokens" };
const scenarios = {
  normal: "Available", empty: "No times", error: "Load failure",
  unavailable: "Time taken", phone: "Invalid phone", checking: "Unconfirmed booking",
};
type Scenario = keyof typeof scenarios;
const options = sessionRates.map(({ minutes }) => ({ value: String(minutes), label: minutes + " min" }));

function Sample({ native }: { native: boolean }) {
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("60");
  const [pass, setPass] = useState(false);
  const [result, setResult] = useState("Choose a duration and enter a name.");

  function chooseDuration(value: string) {
    setDuration(value);
    if (value === "120") setPass(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const minutes = native ? data.get("duration") : duration;
    const client = native ? data.get("name") : name;
    const usePass = native ? data.has("pass") : pass;
    setResult(client + " · " + minutes + " min · " + (usePass ? "Session pass" : "Pay at studio"));
  }

  return (
    <form className="sample" data-runtime={native ? "native" : "react"} onSubmit={submit}>
      <h2>{native ? "Native HTML" : "React Aria"}</h2>
      <p>{native ? "radio · input · checkbox · button" : "ChoiceGroup · Field · Check · ActionButton"}</p>
      {native ? (
        <>
          <div className="pluma-choices" role="radiogroup" aria-label="Duration">
            {options.map(option => (
              <label className="pluma-choice" key={option.value}>
                <input type="radio" name="duration" value={option.value} defaultChecked={option.value === "60"}
                  onChange={event => chooseDuration(event.target.value)} />
                {option.label}
              </label>
            ))}
          </div>
          <label className="pluma-field">Name
            <input className="pluma-input" name="name" required maxLength={120} />
          </label>
          {duration !== "120" && <label className="pluma-check"><input name="pass" type="checkbox" />Use a session pass</label>}
          <button className="pluma-action" type="submit">Review selection</button>
        </>
      ) : (
        <>
          <ChoiceGroup label="Duration" options={options} value={duration} onChange={chooseDuration} />
          <Field label="Name" value={name} onChange={setName} maxLength={120} required />
          {duration !== "120" && <Check label="Use a session pass" selected={pass} onChange={setPass} />}
          <ActionButton type="submit">Review selection</ActionButton>
        </>
      )}
      <output data-testid="sample-result">{result}</output>
    </form>
  );
}

const names = new Set(tokenStyles.match(/--pluma-[\w-]+(?=:)/g));

function Tokens({ compact }: { compact: boolean }) {
  const grid = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<[string, string][]>([]);
  useLayoutEffect(() => {
    const style = getComputedStyle(grid.current!);
    setValues([...names].map(name => [name, style.getPropertyValue(name).trim()]));
  }, [compact]);
  return (
    <div className="tokens" ref={grid}>
      {values.map(([name, value]) => (
        <div key={name} data-token={name}>
          {value.startsWith("#") && <span aria-hidden="true" style={{ backgroundColor: value }} />}
          <code>{name}</code>
          <span>{value}</span>
        </div>
      ))}
    </div>
  );
}

function Catalogue() {
  const [view, setView] = useState<keyof typeof views>("workflow");
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [version, setVersion] = useState(0);
  const [compact, setCompact] = useState(false);

  function restart(next: Scenario) {
    configureScenario(next);
    setScenario(next);
    setVersion(current => current + 1);
  }

  return (
    <main className="pluma-system" data-density={compact && view !== "workflow" ? "compact" : "standard"}>
      <header>
        <strong>pluma</strong>
        <nav aria-label="Design review">
          {Object.entries(views).map(([id, title]) => (
            <button key={id} data-view={id} aria-pressed={id === view}
              onClick={() => setView(id as keyof typeof views)}>{title}</button>
          ))}
        </nav>
      </header>
      {view === "workflow" ? (
        <div className="review">
          <aside>
            <h1>Book a massage</h1>
            <p>Offline preview of <code>/book/</code>. Use sample details. No appointment or email will be created.</p>
            <h2>Booking scenarios</h2>
            <div className="scenarios">
              {Object.entries(scenarios).map(([id, title]) => (
                <button key={id} data-scenario={id} aria-pressed={scenario === id}
                  onClick={() => restart(id as Scenario)}>{title}</button>
              ))}
            </div>
            <p aria-live="polite">{{
              normal: "Choose a duration and time, then confirm with sample details.",
              empty: "The calendar has no open times.",
              error: "The first load fails. Retry to see available times.",
              unavailable: "The first confirmation loses its time slot. Pick another time to finish.",
              phone: "The first submission returns a phone error. Correct the number and confirm again.",
              checking: "The first submission leaves the booking unconfirmed. Check its status to finish.",
            }[scenario]}</p>
            <ActionButton variant="secondary" data-testid="restart" onPress={() => restart(scenario)}>Restart booking</ActionButton>
          </aside>
          <div onClickCapture={event => {
            if ((event.target as Element).closest("a")) event.preventDefault();
          }}>
            <LanguageProvider><NativeBooking key={version} /></LanguageProvider>
          </div>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <h1>{views[view]}</h1>
            <button aria-pressed={compact} onClick={() => setCompact(!compact)}>Compact spacing</button>
          </div>
          {view === "components" ? (
            <>
              <p>Use a session pass for 60 or 90 minutes. Try 120 minutes to see the option disappear.</p>
              <div className="samples">
                <Sample native={false} />
                <Sample native />
              </div>
              <details>
                <summary>Component usage and source</summary>
                <p>Website team · Booking pilot · <code>src/design-system/controls.tsx</code> and <code>controls.css</code></p>
                <p><strong>ChoiceGroup</strong> selects one option. Use arrow keys to change duration. Pass a label, options, value and onChange.</p>
                <p><strong>Field</strong> accepts text, email or phone. Set rows for notes. Use required, maxLength and hint to guide validation.</p>
                <p><strong>Check</strong> toggles a single option. Press Space to switch. Pass selected, onChange and a label.</p>
                <p><strong>ActionButton</strong> submits the form. Use isDisabled until a time is selected. Use secondary for restart and inverse on dark backgrounds.</p>
                <p>For vanilla pages, import controls.css, add <code>pluma-system</code> to the container and use native form controls.</p>
              </details>
            </>
          ) : <Tokens compact={compact} />}
        </>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Catalogue />);
