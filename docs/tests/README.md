# Test Documentation

This folder contains comprehensive documentation for all test cases in the Glanz Rental application.

## Test Structure

```
__tests__/
├── domain/              # Domain layer tests
│   ├── orders/         # Order module domain tests (151 tests)
│   └── customers/      # Customer module domain tests
├── components/          # Component tests
├── api/                # API route tests
├── utils/              # Utility function tests
└── database/           # Database and RLS tests
```

## Test Documentation Files

- **[order-module-tests.md](./order-module-tests.md)** - Comprehensive documentation for Order Module tests (151 test cases)

## Running Tests

### All Tests
```bash
npm test
```

### Order Module Tests Only
```bash
npm test -- __tests__/domain/orders
```

### With Coverage
```bash
npm test:coverage
```

### Watch Mode
```bash
npm test:watch
```

## Test Coverage Goals

- **Domain Layer**: 90%+ coverage
- **Components**: 80%+ coverage
- **API Routes**: 85%+ coverage
- **Utilities**: 95%+ coverage

## Test Standards

All tests follow these standards:
- ✅ Isolated and independent
- ✅ Fast execution (< 100ms per test)
- ✅ Descriptive test names
- ✅ AAA pattern (Arrange, Act, Assert)
- ✅ Edge cases covered
- ✅ Error scenarios tested

