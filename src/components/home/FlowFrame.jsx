import { repoTone } from "@/lib/repo-tone";
import GrainGlow from "./GrainGlow";
import flow from "./flow.module.css";

export default function FlowFrame({ className, repository, children }) {
  return (
    <div className={`${className} ${flow.frame}`} data-repository-tone={repository ? repoTone(repository) : undefined}>
      <div className={flow.backdrop} aria-hidden="true">
        <GrainGlow />
      </div>
      {children}
    </div>
  );
}
