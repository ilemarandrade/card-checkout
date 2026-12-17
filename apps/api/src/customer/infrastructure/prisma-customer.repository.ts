import type { Customer as CustomerRow, Prisma } from '@prisma/client';

import { Customer } from '../domain/customer';
import type { CustomerRepository, CustomerRepositoryFactory } from '../domain/customer-repository';

function toDomainCustomer(row: CustomerRow): Customer {
  const result = Customer.create({
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
  });
  if (!result.ok) throw new Error(`Corrupt customer row ${row.id}`);
  return result.value;
}

export class PrismaCustomerRepository implements CustomerRepository {
  constructor(private readonly db: Prisma.TransactionClient) {}

  async findById(id: string): Promise<Customer | null> {
    const row = await this.db.customer.findUnique({ where: { id } });
    return row ? toDomainCustomer(row) : null;
  }

  async upsertByEmail(customer: Omit<Customer, 'id'>): Promise<Customer> {
    const { fullName, email, phone } = customer;
    const row = await this.db.customer.upsert({
      where: { email },
      create: { fullName, email, phone },
      update: { fullName, phone },
    });
    return toDomainCustomer(row);
  }
}

export const createPrismaCustomerRepository: CustomerRepositoryFactory = (context) =>
  new PrismaCustomerRepository(context as Prisma.TransactionClient);
