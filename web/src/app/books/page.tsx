import type { Metadata } from "next";
import { Books } from "@/components/books/books";

export const metadata: Metadata = { title: "The Books · Reelay" };

export default function BooksPage() {
  return <Books />;
}
