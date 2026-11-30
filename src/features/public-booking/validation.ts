/**
 * validation.ts — validação local dos dados do tutor e do pet.
 * A validação real continua no banco; aqui só evitamos erros óbvios.
 */
import { LIMITS } from './constants';
import { digitsOnly, isValidPhone } from './phone';
import type { DetailsErrors, DetailsValues } from './types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateDetails(values: DetailsValues): DetailsErrors {
  const errors: DetailsErrors = {};

  const tutorName = values.tutorName.trim();
  if (tutorName.length < LIMITS.tutorNameMin) {
    errors.tutorName = `Digite seu nome com pelo menos ${LIMITS.tutorNameMin} letras.`;
  } else if (tutorName.length > LIMITS.tutorNameMax) {
    errors.tutorName = `Use no máximo ${LIMITS.tutorNameMax} caracteres no nome.`;
  }

  if (!isValidPhone(values.tutorPhone) || digitsOnly(values.tutorPhone).length === 0) {
    errors.tutorPhone = 'Digite o telefone com DDD, por exemplo (27) 99999-0000.';
  }

  const email = values.tutorEmail.trim();
  if (email.length > 0 && (!EMAIL_PATTERN.test(email) || email.length > LIMITS.emailMax)) {
    errors.tutorEmail = 'Digite um e-mail válido, como nome@exemplo.com.';
  }

  const petName = values.petName.trim();
  if (petName.length < LIMITS.petNameMin) {
    errors.petName = 'Digite o nome do pet.';
  } else if (petName.length > LIMITS.petNameMax) {
    errors.petName = `Use no máximo ${LIMITS.petNameMax} caracteres no nome do pet.`;
  }

  if (values.petBreed.trim().length > LIMITS.petBreedMax) {
    errors.petBreed = `Use no máximo ${LIMITS.petBreedMax} caracteres na raça.`;
  }

  if (values.notes.trim().length > LIMITS.notesMax) {
    errors.notes = `Use no máximo ${LIMITS.notesMax} caracteres nas observações.`;
  }

  return errors;
}
