export type MeResponse  = {
    user: {
        id: string;
        name: string | null;
        email: string;
        image: string | null;
    };
    tenant: {
        id: string;
    };
}