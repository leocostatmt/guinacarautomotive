/**
 * Define a rota inicial ideal e o rótulo do painel operacional
 * de acordo com o perfil do colaborador (Admin, Mecânico ou Funcionário de Loja).
 */
export function getStaffHomePath(user) {
  if (!user) return '/'
  if (user.role === 'ADMIN') return '/admin'
  if (user.role === 'FUNCIONARIO') {
    return user.mecanico ? '/admin/oficina' : '/admin/pedidos'
  }
  return '/'
}

export function getStaffHomeLabel(user) {
  if (!user) return 'Início'
  if (user.role === 'ADMIN') return 'Central Admin'
  if (user.role === 'FUNCIONARIO') {
    return user.mecanico ? 'Painel da Oficina' : 'Painel da Loja'
  }
  return 'Início'
}
