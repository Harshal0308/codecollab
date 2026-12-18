export const LANGUAGE_CONFIG = {
  javascript: {
    label: "JavaScript",
    boilerplate: "console.log('Hello, World!');",
  },
  python: {
    label: "Python",
    boilerplate: "print('Hello, World!')",
  },
  c: {
    label: "C",
    boilerplate:
      '#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}',
  },
  cpp: {
    label: "C++",
    boilerplate:
      '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}',
  },
  java: {
    label: "Java",
    boilerplate:
      'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}',
  },
};

export const SUPPORTED_LANGUAGES = Object.keys(LANGUAGE_CONFIG);
