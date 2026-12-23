<?php

namespace App\Tests\Order;

use App\Catalog\Catalog;
use App\Order\InvalidInput;
use App\Order\OrderDesk;
use App\Storage\JsonLog;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class OrderDeskTest extends TestCase
{
    private const CUSTOMER = ['name' => 'Test Traveller', 'email' => 'traveller@example.com'];

    /** @param array<mixed> $payload */
    private function place(array $payload, bool $stored): array
    {
        $log = $this->createMock(JsonLog::class);
        $log->expects($stored ? self::once() : self::never())->method('append');

        return (new OrderDesk(new Catalog(\dirname(__DIR__, 2).'/data/catalog.json'), $log))->place($payload);
    }

    public function testTotalComesFromTheCatalogueAndNotFromTheClient(): void
    {
        $order = $this->place(self::CUSTOMER + ['items' => [
            ['slug' => 'meridian-cabin', 'finish' => 'silver', 'quantity' => 2, 'price' => 1],
            ['slug' => 'heritage-trunk', 'finish' => 'cognac', 'quantity' => 1],
        ]], true);

        self::assertSame(2 * 69000 + 118000, $order['total']);
        self::assertMatchesRegularExpression('/^VAY-[0-9A-F]{8}$/', $order['reference']);
    }

    /** @return iterable<string, array{mixed}> */
    public static function badItems(): iterable
    {
        yield 'missing' => [null];
        yield 'empty' => [[]];
        yield 'unknown case' => [[['slug' => 'x', 'finish' => 'silver', 'quantity' => 1]]];
        yield 'finish not offered' => [[['slug' => 'meridian-cabin', 'finish' => 'cognac', 'quantity' => 1]]];
        yield 'negative quantity' => [[['slug' => 'meridian-cabin', 'finish' => 'silver', 'quantity' => -1]]];
        yield 'too many' => [[['slug' => 'meridian-cabin', 'finish' => 'silver', 'quantity' => 6]]];
        yield 'quantity as text' => [[['slug' => 'meridian-cabin', 'finish' => 'silver', 'quantity' => '1']]];
        yield 'not a list of items' => [['meridian-cabin']];
    }

    #[DataProvider('badItems')]
    public function testRejectsBadItems(mixed $items): void
    {
        $this->expectException(InvalidInput::class);
        $this->place(self::CUSTOMER + ['items' => $items], false);
    }

    public function testReportsNameAndEmailTogether(): void
    {
        try {
            $this->place(['name' => '', 'email' => 'nope', 'items' => [['slug' => 'meridian-cabin', 'finish' => 'silver', 'quantity' => 1]]], false);
            self::fail('Expected InvalidInput.');
        } catch (InvalidInput $e) {
            self::assertSame(['name', 'email'], array_keys($e->errors));
        }
    }
}
