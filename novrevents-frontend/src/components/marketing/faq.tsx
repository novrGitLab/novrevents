type Props = {
  title: string
  accent: string
  group: string
  answers: ReadonlyArray<readonly [string, string]>
}

export function Faq({ title, accent, group, answers }: Props) {
  return (
    <section className="faq-spread" aria-labelledby={group}>
      <h2 id={group} className="spread-heading">
        {title} <em>{accent}</em>
      </h2>
      <div className="faq-questions">
        {answers.map(([question, answer]) => (
          <details key={question} name={group}>
            <summary>
              {question}
              <span className="faq-toggle" aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
