import type { Component } from "@/types/page";
import type { PublicPageDetail, PublicPageSummary } from "@/types/page";

type PageRow = {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    content: Component[] | null;
    theme: string | null;
    publishedOn: Date | null;
    [key: string]: unknown;
};

export const toPublicPageDetail = (page: PageRow): PublicPageDetail => ({
    id: page.id,
    slug: page.slug,
    title: page.title,
    description: page.description,
    content: page.content,
    theme: page.theme,
    publishedOn: page.publishedOn,
});

export const toPublicPageSummaryList = (pages: PageRow[]): PublicPageSummary[] => {
    return pages.map(page => ({
        id: page.id,
        slug: page.slug,
        title: page.title,
        description: page.description,
        publishedOn: page.publishedOn,
    }));
};
