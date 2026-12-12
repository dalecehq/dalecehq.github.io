const EMAIL = "kontakt@dalece.com";

export function Contact() {
  return (
    <section
      id="kontakt"
      aria-labelledby="kontakt-tytul"
      className="px-5 py-16 sm:px-8 lg:px-[1.6vw] lg:py-24"
    >
      <h2 id="kontakt-tytul" className="sr-only">
        Kontakt
      </h2>
      <a href={`mailto:${EMAIL}`} className="email-link inline-block">
        {EMAIL}
      </a>
    </section>
  );
}
