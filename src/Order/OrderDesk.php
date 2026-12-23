<?php

namespace App\Order;

use App\Catalog\Catalog;
use App\Storage\JsonLog;

/** Validates a bag against the catalogue, prices it on the server and records it. */
final class OrderDesk
{
    public const MAX_QUANTITY = 5;
    public const MAX_LINES = 20;

    public function __construct(
        private readonly Catalog $catalog,
        private readonly JsonLog $log,
    ) {
    }

    /**
     * @param array<mixed> $payload
     *
     * @return array{reference: string, total: int, currency: string, lines: list<array<string, mixed>>}
     */
    public function place(array $payload): array
    {
        $errors = [];
        $name = self::text($payload['name'] ?? null, 80);
        $email = self::text($payload['email'] ?? null, 160);

        if (mb_strlen($name) < 2) {
            $errors['name'] = 'Enter your name.';
        }
        if (!filter_var($email, \FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Enter a valid email address.';
        }

        [$lines, $total] = $this->price($payload['items'] ?? null, $errors);

        if ($errors) {
            throw new InvalidInput($errors);
        }

        $order = [
            'reference' => 'VAY-'.strtoupper(bin2hex(random_bytes(4))),
            'total' => $total,
            'currency' => $this->catalog->all()['currency'],
            'lines' => $lines,
        ];
        $this->log->append('orders', $order + ['name' => $name, 'email' => $email, 'at' => date(\DATE_ATOM)]);

        return $order;
    }

    /**
     * @param array<string, string> $errors
     *
     * @return array{list<array<string, mixed>>, int}
     */
    private function price(mixed $items, array &$errors): array
    {
        if (!\is_array($items) || !$items || \count($items) > self::MAX_LINES) {
            $errors['items'] = 'Your bag is empty.';

            return [[], 0];
        }

        $lines = [];
        $total = 0;

        foreach ($items as $item) {
            $slug = \is_array($item) && \is_string($item['slug'] ?? null) ? $item['slug'] : '';
            $product = $this->catalog->product($slug);
            $finish = $item['finish'] ?? null;
            $quantity = $item['quantity'] ?? null;

            if (!$product || !\in_array($finish, $product['finishes'], true)
                || !\is_int($quantity) || $quantity < 1 || $quantity > self::MAX_QUANTITY) {
                $errors['items'] = 'One of the cases in your bag is no longer available.';

                return [[], 0];
            }

            $total += $product['price'] * $quantity;
            $lines[] = ['slug' => $slug, 'finish' => $finish, 'quantity' => $quantity, 'price' => $product['price']];
        }

        return [$lines, $total];
    }

    public static function text(mixed $value, int $max): string
    {
        return \is_string($value) ? mb_substr(trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/', '', $value) ?? ''), 0, $max) : '';
    }
}
