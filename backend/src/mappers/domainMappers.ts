export const toDomainResponse = (domain: {
    id: string;
    domain: string;
    isPrimary: boolean;
    createdAt: Date;
}) => ({
    id: domain.id,
    domain: domain.domain,
    isPrimary: domain.isPrimary,
    createdAt: domain.createdAt,
});
export const toDomainResponseList = (domains: {
    id: string;
    domain: string;
    isPrimary: boolean;
    createdAt: Date;
}[]) => domains.map(toDomainResponse);
