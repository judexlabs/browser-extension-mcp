import { ArrowRightIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { getInquestDictionary } from '@/i18n/dictionaries/inquest';
import type { Locale } from '@/i18n/locales';
import { getRuleGroups } from '@/lib/rule-groups';

export interface RulesOverviewProps {
  readonly locale: Locale;
}

export function RulesOverview({ locale }: RulesOverviewProps) {
  const ruleGroups = getRuleGroups(locale);
  const copy = getInquestDictionary(locale).rules;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {ruleGroups.map((group) => {
        const isVeto = group.severity === 'veto';
        const badgeLabel = `${isVeto ? copy.vetoLabel : copy.warnLabel} · ${group.rules.length}`;

        return (
          <Card key={group.id} className="h-full">
            <CardHeader className="gap-2">
              <div className="flex items-start justify-between gap-3">
                <CardTitle className="text-base">{group.title}</CardTitle>
                {isVeto ? (
                  <Badge
                    variant="destructive"
                    className="shrink-0 font-mono whitespace-nowrap tabular-nums"
                  >
                    {badgeLabel}
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="shrink-0 border-amber-500/30 bg-amber-500/10 font-mono whitespace-nowrap text-amber-700 tabular-nums dark:text-amber-400"
                  >
                    {badgeLabel}
                  </Badge>
                )}
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {group.description}
              </p>
            </CardHeader>

            <CardContent className="flex-1">
              <ul
                aria-label={`${group.title}${copy.listAriaSuffix}`}
                className="divide-y divide-border border-t border-border"
              >
                {group.rules.map((rule) => (
                  <li key={rule.id} className="flex flex-col gap-0.5 py-2.5">
                    <code className="font-mono text-xs font-medium break-words text-foreground">
                      {rule.id}
                    </code>
                    <span className="text-xs text-muted-foreground">{rule.title}</span>
                  </li>
                ))}
              </ul>
            </CardContent>

            <CardFooter className="mt-auto border-t border-border">
              <a
                href={group.docsUrl}
                className="inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>
                  {copy.inspectGroupPrefix}
                  {group.title}
                  {copy.inspectGroupSuffix}
                </span>
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </a>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}
