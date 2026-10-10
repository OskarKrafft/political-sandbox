"use client";

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface NewsTickerProps {
  className?: string;
  headlines?: string[];
}

export const NewsTicker = ({ className, headlines }: NewsTickerProps) => {
  const t = useTranslations('NewsTicker');
  const newsItems = headlines ?? [
    t('items.0'),
    t('items.1'),
    t('items.2'),
    t('items.3'),
    t('items.4'),
  ];
  const duplicatedItems = [...newsItems, ...newsItems];

  return (
    <div className={cn("bg-card border-y border-border overflow-hidden py-2", className)}>
      <div className="flex animate-ticker">
        {duplicatedItems.map((item, index) => (
          <div
            key={index}
            className="flex items-center shrink-0 px-8"
          >
            <span className="w-2 h-2 rounded-full bg-primary mr-4" />
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              {item}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
