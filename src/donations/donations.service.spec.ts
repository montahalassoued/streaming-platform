import { DonationsService } from "./donations.service";

describe("DonationsService", () => {
  const repo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const provider = { createCheckout: jest.fn(), mapEventToStatus: jest.fn() };
  let service: DonationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DonationsService(repo as never, provider as never);
  });

  it("creates a pending donation and attaches checkout details", async () => {
    const pending = {
      id: "d-1",
      amountCents: 500,
      currency: "USD",
      status: "pending",
    };
    repo.create.mockReturnValue(pending);
    repo.save
      .mockResolvedValueOnce(pending)
      .mockImplementation(async (value) => value);
    provider.createCheckout.mockResolvedValue({
      providerPaymentId: "pay-1",
      checkoutUrl: "https://pay",
    });

    await expect(
      service.create({
        streamId: "s-1",
        userId: "u-1",
        amountCents: 500,
        currency: "USD",
      }),
    ).resolves.toEqual({
      donation: expect.objectContaining({ providerPaymentId: "pay-1" }),
      paymentUrl: "https://pay",
    });
  });

  it("returns null for unknown update and removal targets", async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(
      service.update("missing", { status: "completed" }),
    ).resolves.toBeNull();
    await expect(service.remove("missing")).resolves.toBeNull();
  });

  it("maps a recognized webhook event to a saved status", async () => {
    const donation = {
      id: "d-1",
      providerPaymentId: "pay-1",
      status: "pending",
    };
    repo.findOneBy.mockResolvedValue(donation);
    provider.mapEventToStatus.mockReturnValue("completed");
    repo.save.mockImplementation(async (value) => value);
    await expect(
      service.handleWebhook({
        providerPaymentId: "pay-1",
        event: "payment.completed",
      } as never),
    ).resolves.toEqual(expect.objectContaining({ status: "completed" }));
  });

  it("ignores unknown webhook payments and unrecognized events", async () => {
    repo.findOneBy.mockResolvedValueOnce(null);
    await expect(
      service.handleWebhook({
        providerPaymentId: "unknown",
        event: "test",
      } as never),
    ).resolves.toBeNull();
    repo.findOneBy.mockResolvedValueOnce({ id: "d-1", status: "pending" });
    provider.mapEventToStatus.mockReturnValue(null);
    await expect(
      service.handleWebhook({
        providerPaymentId: "pay-1",
        event: "unknown",
      } as never),
    ).resolves.toBeNull();
  });
});
