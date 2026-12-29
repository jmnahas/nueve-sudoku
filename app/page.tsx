import { chatGPTSignInPath, chatGPTSignOutPath } from "./chatgpt-auth";
import Sudoku from "./Sudoku";

export default function Home() {
  return (
    <Sudoku login={chatGPTSignInPath("/")} logout={chatGPTSignOutPath("/")} />
  );
}
