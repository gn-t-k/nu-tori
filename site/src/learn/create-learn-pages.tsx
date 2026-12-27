import { AppStoreBadge } from "../app-store-badge";
import { appStoreCampaignUrl } from "../app-store-campaign-url";
import { appStoreListing } from "../app-store-listing";
import { medicalDisclaimer } from "../medical-disclaimer";
import type { SitePage } from "../site-page";
import type { AppIntroduction, LearnArticle, LearnClaim, LearnSource } from "./learn-article";

export const createLearnPages = (articles: readonly LearnArticle[]): readonly SitePage[] => [
  {
    outputPath: indexPath,
    title: `${indexLabel} | nu-tori`,
    description:
      "「何を食べればいい？」「プロテインを飲めばいいの？」に自分で答えられるようになる、ダイエットの基本。科学的な根拠にもとづく説明と、nu-tori があなたのダイエットをどう助けるかをまとめました。",
    kind: "public",
    footerLabel: indexLabel,
    Content: () => <LearnIndex articles={articles} />,
  },
  ...articles.map((article, index): SitePage => ({
    outputPath: articlePath(article),
    title: `${article.question} | nu-tori`,
    description: article.description,
    kind: "indexed",
    Content: () => <LearnArticlePage article={article} next={articles[index + 1]} />,
  })),
];

const indexPath = "/learn";
const indexLabel = "遠回りしないためのダイエットの基本";

const articlePath = (article: LearnArticle) => `${indexPath}/${article.slug}`;

const LearnArticlePage = ({
  article: { slug, question, Lead, claims, introduction, closing, sources, decidedByNuTori },
  next,
}: {
  article: LearnArticle;
  next: LearnArticle | undefined;
}) => (
  <>
    <p>
      <a href={indexPath}>{indexLabel}</a>
    </p>
    <h1>{question}</h1>
    <Lead />
    {claims.map((claim) => (
      <Claim claim={claim} />
    ))}
    {introduction === undefined ? null : <Introduction introduction={introduction} slug={slug} />}
    <h2 id="sources">出典</h2>
    <details class="learn-details">
      <summary>{closing?.sourcesSummary ?? `もとにした資料（${sources.length} 件）`}</summary>
      <Sources
        sources={sources}
        decidedByNuTori={decidedByNuTori}
        preface={closing?.sourcesPreface}
      />
    </details>
    <p>{closing?.disclaimer ?? medicalDisclaimer}</p>
    <nav>
      <ul>
        {next === undefined ? null : (
          <li>
            次の問い:{" "}
            <a href={articlePath(next)} rel="next">
              {next.question}
            </a>
          </li>
        )}
        <li>
          <a href={indexPath}>{indexLabel}</a>
        </li>
      </ul>
    </nav>
  </>
);

const Claim = ({ claim: { heading, Research, NuTori } }: { claim: LearnClaim }) => (
  <>
    <h2>{heading}</h2>
    <Research />
    {NuTori === undefined ? null : (
      <>
        <h3>nu-tori では</h3>
        <NuTori />
      </>
    )}
  </>
);

const Introduction = ({
  introduction: { heading, Content },
  slug,
}: {
  introduction: AppIntroduction;
  slug: string;
}) => (
  <>
    <h2>{heading}</h2>
    <Content />
    <p>
      <AppStoreBadge href={appStoreCampaignUrl(appStoreListing, `learn-${slug}`)} />
    </p>
  </>
);

const LearnIndex = ({ articles }: { articles: readonly LearnArticle[] }) => (
  <>
    <h1>{indexLabel}</h1>
    <p>
      ダイエットを始めようと思うと、「何を食べればいい？」「プロテインを飲めばいいの？」と考えがちです。栄養の知識・体が変わるメカニズムを知っておくと、その答えも、ほかのいろいろなダイエット法の意味も、自分で考えてわかるようになります。科学的な根拠にもとづく説明と、nu-tori
      があなたのダイエットをどう助けるかをまとめました。
    </p>
    <ol>
      {articles.map((article) => (
        <li>
          <a href={articlePath(article)}>{article.question}</a>
        </li>
      ))}
    </ol>
    <h2 id="sources">出典</h2>
    <Sources
      sources={uniqueBy(
        articles.flatMap((article) => article.sources),
        (source) => source.url,
      )}
      decidedByNuTori={uniqueBy(
        articles.flatMap((article) => article.decidedByNuTori),
        (rule) => rule,
      )}
    />
    <p>{medicalDisclaimer}</p>
  </>
);

const Sources = ({
  sources,
  decidedByNuTori,
  preface = "このページは、次の資料をもとに書きました。",
}: {
  sources: readonly LearnSource[];
  decidedByNuTori: readonly string[];
  preface?: string | undefined;
}) => (
  <>
    {decidedByNuTori.length === 0 ? (
      <p>{preface}</p>
    ) : (
      <p>
        nu-tori は、次の資料をもとに書き、決まりを決めました。資料の値をどう当てはめるかは nu-tori
        が決めています。
      </p>
    )}
    <ul class="learn-sources">
      {sources.map(({ claim, citation, url, linkLabel }) => (
        <li>
          {claim}: {citation} <a href={url}>{linkLabel}</a>
        </li>
      ))}
    </ul>
    {decidedByNuTori.length === 0 ? null : (
      <>
        <h3>nu-tori が決めたもの</h3>
        <p>
          次の決まりは、資料に拠らず nu-tori
          が決めました。使っていただいた記録を見て、これから直すことがあります。
        </p>
        <ul>
          {decidedByNuTori.map((rule) => (
            <li>{rule}</li>
          ))}
        </ul>
      </>
    )}
  </>
);

const uniqueBy = <T,>(items: readonly T[], keyOf: (item: T) => string): readonly T[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
