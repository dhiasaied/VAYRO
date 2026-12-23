<?php

namespace App\Order;

final class InvalidInput extends \DomainException
{
    /** @param array<string, string> $errors field name => message */
    public function __construct(public readonly array $errors)
    {
        parent::__construct('The submitted data is not valid.');
    }
}
