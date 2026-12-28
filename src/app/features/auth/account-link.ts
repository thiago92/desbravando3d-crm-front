import { HttpErrorResponse } from '@angular/common/http';

export const firstAccessMessage =
  'Se o primeiro acesso estiver pendente, enviaremos um novo link. Use o e-mail mais recente.';

export function accountLinkError(error: HttpErrorResponse): string {
  if (error.status === 429) return 'Muitas tentativas. Aguarde um minuto e tente novamente.';
  if (error.status === 503)
    return 'Serviço temporariamente indisponível. Tente novamente mais tarde.';
  return 'Não foi possível concluir a solicitação. Tente novamente em instantes.';
}
