// AI Generated Code by Deloitte + Cursor (BEGIN)
import { faker } from '@faker-js/faker';

export interface FakeUser {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  username: string;
  password: string;
  phone: string;
  dob: string;
  address: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
}

export class DataFactory {
  static seed(value: number): void {
    faker.seed(value);
  }

  static user(overrides: Partial<FakeUser> = {}): FakeUser {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    return {
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`,
      email: faker.internet.email({ firstName, lastName, provider: 'qa.example.com' }),
      username: faker.internet.userName({ firstName, lastName }),
      password: `${faker.internet.password({ length: 12, memorable: false })}!1A`,
      phone: faker.phone.number(),
      dob: faker.date.birthdate({ min: 21, max: 65, mode: 'age' }).toISOString(),
      address: {
        street: faker.location.streetAddress(),
        city: faker.location.city(),
        state: faker.location.state({ abbreviated: true }),
        zip: faker.location.zipCode(),
        country: faker.location.country(),
      },
      ...overrides,
    };
  }

  static product(): { name: string; sku: string; price: number; description: string } {
    return {
      name: faker.commerce.productName(),
      sku: faker.string.alphanumeric(10).toUpperCase(),
      price: Number(faker.commerce.price({ min: 10, max: 500 })),
      description: faker.commerce.productDescription(),
    };
  }

  static company(): { name: string; ein: string; industry: string } {
    return {
      name: faker.company.name(),
      ein: `${faker.string.numeric(2)}-${faker.string.numeric(7)}`,
      industry: faker.company.buzzNoun(),
    };
  }
}
// AI Generated Code by Deloitte + Cursor (END)
