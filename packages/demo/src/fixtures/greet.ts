export type GreetInput = {
  firstName: string;
  lastName: string;
};

export type GreetOutput = {
  peopleGreeted: number;
  greetingTitle: string;
  greetingNotes?: string;
};

export const GREET_INPUT: GreetInput = {
  firstName: 'Ada',
  lastName: 'Lovelace',
};
