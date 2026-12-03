import { notFound } from "next/navigation";

// Unimplemented platform module slugs must not fall through to the retired
// demo console. Add an explicit route only when its API and permission
// contract are implemented and tested.
export default function UnimplementedPlatformModulePage() {
  notFound();
}
