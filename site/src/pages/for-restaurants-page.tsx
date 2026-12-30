import { siteOrigin } from "../site-origin";
import type { SitePage } from "../site-page";
import { supportContact } from "../support-contact";

const outputPath = "/for-restaurants";

export const forRestaurantsPage: SitePage = {
  outputPath,
  title: "お店の方へ | nu-tori",
  description: "nu-tori が、お店の公式サイトを読む目的と、アクセスの断り方をまとめています。",
  kind: "unindexed",
  Content: () => (
    <>
      <h1>お店の方へ</h1>
      <p>
        アクセスの記録に次のどちらかの名乗りがあれば、食事を記録するアプリ nu-tori
        からの自動のアクセスです。
      </p>
      <pre>
        <code>{`nu-tori (+${siteOrigin}${outputPath})\nMozilla/5.0 (compatible; nu-tori; +${siteOrigin}${outputPath})`}</code>
      </pre>
      <p>
        お店が公表している栄養成分の値を、アプリの利用者に公表どおりに見せるため、公式サイトを読みます。
      </p>

      <h2>アクセスを断る</h2>
      <p>次のどちらでも断れます。</p>

      <h3>robots.txt に書く</h3>
      <p>栄養成分の表を置いているドメインの robots.txt に、次の2行を足してください。</p>
      <pre>
        <code>{"User-agent: nu-tori\nDisallow: /"}</code>
      </pre>
      <p>
        次に読みに行ったときに断りを確かめ、表を読むのも、アプリで値を見せるのもやめます。そのあとも、断りが続いているかを見るため、robots.txt
        だけは読むことがあります。
      </p>
      <p>
        次に読みに行くのは、ふつう、最後に表を確かめてから7日たったあと、利用者がお店の値を調べたときです。急ぐときは、フォームかメールで連絡してください。
      </p>

      <h3>フォームかメールで連絡する</h3>
      <p>お店の名前とサイトのアドレスを、次のどちらかに送ってください。</p>
      <p>
        メールを送る前に、<a href="/support">サポート</a>
        のページで、メールの取り扱いの案内をお読みください。
      </p>
      <ul>
        <li>
          <a href={supportContact.formUrl}>nu-tori 問い合わせフォーム</a>
        </li>
        <li>
          メール: <a href={`mailto:${supportContact.email}`}>{supportContact.email}</a>
        </li>
      </ul>
      <p>
        連絡を確かめたら、表を読むのも、アプリで値を見せるのもやめます。希望があれば、登録した値も消します。
      </p>

      <h2>値の誤りを知らせる</h2>
      <p>同じフォームかメールに、お店の名前、品の名前、誤っている値を送ってください。</p>

      <h2>読むものと間隔</h2>
      <ul>
        <li>
          読むのは、お店か運営会社の公式サイトにある栄養成分の値と、それを探すためにたどる公式サイトのページ、robots.txt
          です。値が公式サイトからリンクされた別のドメインの PDF
          や画像にあれば、それも読みます。ログインの要るページは読みません。
        </li>
        <li>
          ページはブラウザで開くことがあります。そのときは、ページの表示に使うスクリプトなども読み込みます。
        </li>
        <li>
          表を登録・更新するときと、利用者がお店の値を調べたときに読みます。登録したお店は、最後に表を確かめてから7日たつまでは読みに行きません。誤って登録した表を取り消したときは、7日を待たずに読むことがあります。
        </li>
        <li>続けて読めないときは、次に読むまでの間隔を延ばします。</li>
        <li>
          robots.txt に nu-tori の名指しがなければ、<code>User-agent: *</code> の決まりに従います。
        </li>
      </ul>
    </>
  ),
};
