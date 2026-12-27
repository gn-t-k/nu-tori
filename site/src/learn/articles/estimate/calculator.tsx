import type { Child } from "hono/jsx";

export const Calculator = ({
  name,
  title,
  note,
  privacyNote,
  incompleteMessage,
  invalidMessage,
  answer,
  children,
}: {
  name: string;
  title: string;
  note: string;
  privacyNote?: string;
  incompleteMessage: string;
  invalidMessage: string;
  answer: Child;
  children: Child;
}) => (
  <fieldset class="calculator" data-calculator={name} hidden>
    <legend>{title}</legend>
    <p>{note}</p>
    {children}
    <output>
      <div data-result="incomplete">{incompleteMessage}</div>
      <div data-result="invalid" hidden>
        {invalidMessage}
      </div>
      <div data-result="answer" hidden>
        {answer}
      </div>
    </output>
    {privacyNote === undefined ? null : <small>{privacyNote}</small>}
  </fieldset>
);

export const NumberField = ({
  name,
  label,
  unit,
  example,
}: {
  name: string;
  label: string;
  unit: string;
  example: string;
}) => (
  <label>
    {label}
    <span class="calculator-number">
      <input data-field={name} type="text" value={example} inputmode="decimal" autocomplete="off" />
      {unit}
    </span>
  </label>
);
