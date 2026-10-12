import { redirect } from 'next/navigation';

/** Страница «Персонаж» объединена с «Главной»: старые ссылки и закладки ведут туда. */
export default function CharacterRedirect() {
  redirect('/dashboard');
}
