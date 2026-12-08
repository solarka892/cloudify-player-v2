import type { Me } from "@/api/types";
import { PageLight } from "@/features/library/PageLight";
import { LocalFilesView } from "@/features/local/LocalFilesView";
import { useT } from "@/i18n";

/**
 * «Мои файлы»: a tab of its own for the music from this computer. The big
 * word and one lead line on the light, then the wall with its actions: add
 * files or a folder (or drop them), keep a copy in Cloudify, lay the wall out
 * by album or artist; each file's «…» has «Изменить…».
 */
export function MyFilesPage({ me }: { me: Me }) {
  const t = useT();
  return (
    // The ground behind the light is what its grain blends into; without it the grain shows as haze.
    <div className="relative isolate min-h-full bg-ground">
      <PageLight cover={null} />
      <div className="@container relative z-10 px-14 pb-12 phone:px-4 phone:pb-10">
        <h1 className="whitespace-nowrap pt-[clamp(80px,13vh,104px)] font-display font-extrabold text-[length:min(108px,12.5cqi,15vh)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)] phone:pt-[calc(var(--phone-top)+24px)]">
          {t.local.title}
        </h1>
        <p className="mt-[18px] mb-[22px] max-w-[60ch] text-pretty text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)] phone:mt-3 phone:mb-4 phone:text-[15px] phone:leading-[1.4]">
          {t.local.lead}
        </p>
        <LocalFilesView me={me} place="tab" />
      </div>
    </div>
  );
}
