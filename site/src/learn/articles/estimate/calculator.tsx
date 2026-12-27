import type { Child } from "hono/jsx";

export const Calculator = ({
  name,
  title,
  answerLabel,
  invalidMessage,
  children,
}: {
  name: string;
  title: string;
  answerLabel: string;
  invalidMessage: string;
  children: Child;
}) => (
  <fieldset class="calculator" data-calculator={name} hidden>
    <legend>{title}</legend>
    {children}
    <output>
      <span data-result="incomplete">数字を全部入れると、答えが出ます。</span>
      <span data-result="invalid" hidden>
        {invalidMessage}
      </span>
      <span data-result="answer" hidden>
        {answerLabel}
        <strong data-value />
      </span>
    </output>
    <small>入れた数字は、保存も送信もしません。</small>
  </fieldset>
);

export const NumberField = ({
  name,
  label,
  unit,
}: {
  name: string;
  label: string;
  unit: string;
}) => (
  <label>
    {label}
    <span class="calculator-number">
      <input data-field={name} type="text" inputmode="decimal" autocomplete="off" />
      {unit}
    </span>
  </label>
);
