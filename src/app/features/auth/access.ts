import type { PermissionCode } from '../usuarios/users-preview';

export const routePermissions = {
  inicio: 'dashboard:view',
  produtos: 'products:view',
  insumos: 'supplies:view',
  precificacao: 'pricing:view',
  encomendas: 'orders:view',
  consignado: 'consignments:view',
  'clientes-lojas': 'contacts:view',
  financeiro: 'finance:view',
  usuarios: 'users:manage',
} as const satisfies Record<string, PermissionCode>;
