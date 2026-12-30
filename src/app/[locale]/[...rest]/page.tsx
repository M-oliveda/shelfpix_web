import { notFound } from "next/navigation";

export { generateMetadata } from "../not-found";

/**
 * Any unknown path under a locale renders the localized 404 page instead of the global one. The
 * page re-exports the 404 metadata: a nested `not-found.tsx` does not set the document title.
 */
export default function CatchAllPage(): never {
    notFound();
}
