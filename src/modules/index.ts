/**
 * Fachada Modular de Domínios (v2)
 * Ponto único de entrada para desacoplar gradualmente src/lib/storage.ts em repositórios por domínio.
 */
import { db } from '../lib/storage';
import { authService } from '../lib/authService';
import { idbStorage } from '../lib/idbStorage';
import { canAccessModule, getPlanDetails, getSaaSPlans } from '../lib/saasPlans';

export const DomainModules = {
  auth: authService,
  offlineIdb: idbStorage,
  plans: {
    canAccessModule,
    getPlanDetails,
    getSaaSPlans,
  },
  organizations: {
    list: () => db.getOrganizations(),
    getById: (id: string) => db.getOrganization(id),
  },
  users: {
    list: () => db.getUsers(),
    getCurrent: () => db.getCurrentUser(),
    setCurrent: (user: Parameters<typeof db.setCurrentUser>[0]) => db.setCurrentUser(user),
  },
  students: {
    listByOrg: (orgId: string) => db.getStudents(orgId),
  },
  lessons: {
    listByOrg: (orgId: string) => db.getLessons(orgId),
  },
  finance: {
    getReceivables: (orgId: string) => db.getAccountsReceivable(orgId),
    getPayments: (orgId: string) => db.getPayments(orgId),
    getExpenses: (orgId: string) => db.getExpenses(orgId),
  },
};
