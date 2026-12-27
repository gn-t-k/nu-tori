import type { Child } from "hono/jsx";

export const Calculator = ({
  name,
  title,
  invalidMessage,
  answer,
  children,
}: {
  name: string;
  title: string;
  invalidMessage: string;
  answer: Child;
  children: Child;
}) => (
  <fieldset class="calculator" data-calculator={name} hidden>
    <legend>{title}</legend>
    <p>例の数字が入っています。自分の数字に書き換えてください。</p>
    {children}
    <output>
      <div data-result="incomplete">数字を全部入れると、答えが出ます。</div>
      <div data-result="invalid" hidden>
        {invalidMessage}
      </div>
      <div data-result="answer" hidden>
        {answer}
      </div>
    </output>
    <small>入れた数字は、保存も送信もしません。</small>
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
