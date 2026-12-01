export function nameCommand(): void {
  console.log(askModel('name the features'));
}

function askModel(question: string): string {
  return question.toUpperCase();
}
