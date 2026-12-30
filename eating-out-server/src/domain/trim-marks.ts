export const trimMarks = (name: string): string => name.replaceAll(marksAround, "");

const marksAround = /^[\s★☆◆◇■□●○◎▲△▼▽♪※]+|[\s★☆◆◇■□●○◎▲△▼▽♪※]+$/gu;
