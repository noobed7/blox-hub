import type { Session } from "next-auth";

export type BaseRouteContext = {
    params: Promise<{}>;
};

export type AuthedRouteContext = BaseRouteContext & {
    session: Session;
    clientGuid: string;
};
