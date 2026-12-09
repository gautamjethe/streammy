<?php

namespace App\Exceptions;

use RuntimeException;

class InsufficientPointsException extends RuntimeException
{
    public function __construct(public int $balance, public int $needed)
    {
        parent::__construct("Not enough points: you have {$balance}, this needs {$needed}.");
    }
}
