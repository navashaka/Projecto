import { useState, type FormEvent } from 'react'

const Calculator = () => {
  const [firstNumber, setFirstNumber] = useState('')
  const [secondNumber, setSecondNumber] = useState('')
  const [operation, setOperation] = useState('+')
  const [result, setResult] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const calculate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const first = Number(firstNumber)
    const second = Number(secondNumber)

    if (operation === '/' && second === 0) {
      setError('Cannot divide by zero.')
      setResult(null)
      return
    }

    const value = operation === '+'
      ? first + second
      : operation === '-'
        ? first - second
        : operation === '*'
          ? first * second
          : first / second

    if (!Number.isFinite(value)) {
      setError('Enter numbers that produce a finite result.')
      setResult(null)
      return
    }

    setError(null)
    setResult(value)
  }

  return (
    <section aria-label="Calculator">
      <h2 className="h6 mb-3">Calculator</h2>
      <form onSubmit={calculate}>
        <div className="d-flex gap-2 mb-2">
          <input
            className="form-control form-control-sm"
            type="number"
            step="any"
            aria-label="First number"
            placeholder="First number"
            value={firstNumber}
            onChange={(event) => setFirstNumber(event.currentTarget.value)}
            required
          />
          <select
            className="form-select form-select-sm calculator-operation"
            aria-label="Operation"
            value={operation}
            onChange={(event) => setOperation(event.currentTarget.value)}
          >
            <option value="+">+</option>
            <option value="-">−</option>
            <option value="*">×</option>
            <option value="/">÷</option>
          </select>
        </div>
        <input
          className="form-control form-control-sm mb-2"
          type="number"
          step="any"
          aria-label="Second number"
          placeholder="Second number"
          value={secondNumber}
          onChange={(event) => setSecondNumber(event.currentTarget.value)}
          required
        />
        <button className="btn btn-primary btn-sm w-100" type="submit">
          Calculate
        </button>
      </form>
      {error && (
        <p className="text-danger small mb-0 mt-2" role="alert">
          {error}
        </p>
      )}
      {result !== null && (
        <p className="mb-0 mt-3" role="status">
          Result: <strong>{result}</strong>
        </p>
      )}
    </section>
  )
}

export default Calculator
