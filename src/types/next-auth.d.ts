import "next-auth";

declare module "next-auth" {
  interface User {
    companyId?: string;
  }

  interface Session {
    user: {
      id: string;
      companyId: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    companyId?: string;
  }
}
